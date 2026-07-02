// Deterministic self-check for the pure scheduler. Run with:
//   npx tsx src/main/scheduler.selfcheck.ts
// Drives scheduler.tick() with an injected fake clock — no real timers.
import { createScheduler, inScheduleWindow, formatCountdown, type SchedulerDeps } from './scheduler'
import {
  DEFAULTS,
  type Settings,
  type BreakShowPayload,
  type PreBreakPayload
} from '../shared/types'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error('FAIL: ' + msg)
}

/** Local-time timestamp on a fixed date, so schedule tests are TZ-independent. */
function at(h: number, m: number, s = 0): number {
  return new Date(2026, 0, 5, h, m, s).getTime()
}

interface Call {
  t: number
  name: string
  arg?: unknown
}

function makeHarness(
  cfg: Settings,
  startAt: number
): {
  s: ReturnType<typeof createScheduler>
  calls: Call[]
  label: () => string
  info: () => string
  pausedFlag: () => boolean | null
  now: () => number
  advance: (seconds: number) => void
  setIdle: (seconds: number) => void
  named: (name: string) => Call[]
} {
  let now = startAt
  let label = ''
  let info = ''
  // >= 2 so waitWhileTyping (on in DEFAULTS) never holds unless a test asks.
  let idle = 2
  let pausedFlag: boolean | null = null
  const calls: Call[] = []
  const log =
    (name: string) =>
    (arg?: unknown): void => {
      calls.push({ t: now, name, arg })
    }
  const deps: SchedulerDeps = {
    getSettings: () => cfg,
    showBreak: log('showBreak'),
    endBreak: log('endBreak'),
    tickBreak: log('tickBreak'),
    showPreBreak: log('showPreBreak'),
    tickPreBreak: log('tickPreBreak'),
    hidePreBreak: log('hidePreBreak'),
    setTrayLabel: (l) => {
      label = l
    },
    setTrayInfo: (l) => {
      info = l
    },
    onPauseChange: (p) => {
      pausedFlag = p
    },
    getIdleSeconds: () => idle,
    canLock: false,
    now: () => now
  }
  const s = createScheduler(deps)
  return {
    s,
    calls,
    label: () => label,
    info: () => info,
    pausedFlag: () => pausedFlag,
    now: () => now,
    advance: (seconds: number): void => {
      for (let i = 0; i < seconds; i++) {
        now += 1000
        s.tick()
      }
    },
    setIdle: (seconds: number): void => {
      idle = seconds
    },
    named: (name: string) => calls.filter((c) => c.name === name)
  }
}

const SEC = 1000
const MIN = 60 * SEC

// ---------------------------------------------------------------------------
// 0. formatCountdown + inScheduleWindow (incl. overnight window).
assert(formatCountdown(0) === '0:00', 'formatCountdown(0)')
assert(formatCountdown(-5000) === '0:00', 'formatCountdown(-5000)')
assert(formatCountdown(65_000) === '1:05', 'formatCountdown(65000)')
assert(formatCountdown(20 * MIN) === '20:00', 'formatCountdown(20min)')

assert(inScheduleWindow(at(12, 0), '09:00', '18:00'), 'noon inside 09-18')
assert(!inScheduleWindow(at(8, 59), '09:00', '18:00'), '08:59 outside 09-18')
assert(inScheduleWindow(at(9, 0), '09:00', '18:00'), '09:00 inside 09-18 (inclusive start)')
assert(!inScheduleWindow(at(18, 0), '09:00', '18:00'), '18:00 outside 09-18 (exclusive end)')
assert(inScheduleWindow(at(23, 30), '22:00', '06:00'), '23:30 inside overnight 22-06')
assert(inScheduleWindow(at(2, 0), '22:00', '06:00'), '02:00 inside overnight 22-06')
assert(inScheduleWindow(at(5, 59), '22:00', '06:00'), '05:59 inside overnight 22-06')
assert(!inScheduleWindow(at(6, 0), '22:00', '06:00'), '06:00 outside overnight 22-06')
assert(!inScheduleWindow(at(12, 0), '22:00', '06:00'), 'noon outside overnight 22-06')
assert(inScheduleWindow(at(22, 0), '22:00', '06:00'), '22:00 inside overnight 22-06')

// ---------------------------------------------------------------------------
// 1. Long-break priority + long resets rest AND blink. headsUpMs 0 -> no pill.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkIntervalMs: 3 * MIN,
    blinkDurationMs: 6 * SEC,
    restIntervalMs: 10 * MIN,
    restDurationMs: 20 * SEC,
    longIntervalMs: 10 * MIN,
    longDurationMs: 60 * SEC,
    headsUpMs: 0,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule()
  h.advance(1500)

  const fires = h.named('showBreak').map((c) => ({
    mode: (c.arg as BreakShowPayload).mode,
    rel: (c.t - t0) / 1000
  }))
  const expected = [
    { mode: 'blink', rel: 180 },
    { mode: 'blink', rel: 360 },
    { mode: 'blink', rel: 540 },
    { mode: 'long', rel: 600 }, // rest was due at 600 too: long wins
    { mode: 'blink', rel: 780 }, // long reset blink (else it would fire at 720)
    { mode: 'blink', rel: 960 },
    { mode: 'blink', rel: 1140 },
    { mode: 'long', rel: 1200 }, // long reset rest to 1200; long wins again
    { mode: 'blink', rel: 1380 }
  ]
  assert(
    JSON.stringify(fires) === JSON.stringify(expected),
    `long priority/reset sequence, got ${JSON.stringify(fires)}`
  )
  assert(
    fires.every((f) => f.mode !== 'rest'),
    'rest never fires when long always covers it'
  )
  const long = h.named('showBreak')[3].arg as BreakShowPayload
  assert(long.message === cfg.longMessage, 'long break carries cfg.longMessage')
  assert(long.durationSec === 60, 'long durationSec')
  assert(long.theme === cfg.theme, 'payload theme')
  assert(long.soundEnabled === cfg.soundEnabled, 'payload soundEnabled')
  assert(long.soundVolume === cfg.soundVolume, 'payload soundVolume')
  assert(long.strict === cfg.strictMode, 'payload strict')
  assert(long.canLock === false, 'payload canLock mirrors deps.canLock')
  assert(long.postponesLeft === null, 'no postpone limit -> postponesLeft null')
  assert(h.named('showPreBreak').length === 0, 'headsUpMs 0 disables the pill entirely')
}

// ---------------------------------------------------------------------------
// 2. Work-hours schedule gating with an overnight window (22:00-06:00).
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 10 * MIN,
    restDurationMs: 20 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: true,
    scheduleStart: '22:00',
    scheduleEnd: '06:00'
  }

  // 2a. Daytime is OFF hours: nothing fires, tray says so.
  {
    const h = makeHarness(cfg, at(12, 0))
    h.s.reschedule()
    h.advance(700) // past the 600s rest interval
    assert(h.named('showBreak').length === 0, 'off hours: no breaks fire')
    assert(h.named('showPreBreak').length === 0, 'off hours: no pill')
    assert(h.label() === 'Off hours', `off hours tray label, got '${h.label()}'`)
    assert(h.info() === '', 'off hours: empty tray info line')
  }

  // 2b. Break due just past the window edge: pill shows in-window at 05:59:50,
  //     then the 06:00 boundary cancels it and the break never fires.
  {
    const h = makeHarness(cfg, at(5, 50, 5)) // rest due 06:00:05
    h.s.reschedule()
    h.advance(600)
    const pills = h.named('showPreBreak')
    assert(pills.length === 1, `boundary: pill shown once, got ${pills.length}`)
    assert((pills[0].arg as PreBreakPayload).inSec === 15, 'boundary: pill inSec 15')
    assert((pills[0].arg as PreBreakPayload).mode === 'rest', 'boundary: pill mode rest')
    const ticks = h.named('tickPreBreak')
    assert(ticks.length === 9, `boundary: 9 pill ticks (14..6), got ${ticks.length}`)
    assert(ticks[0].arg === 14 && ticks[8].arg === 6, 'boundary: pill tick values')
    assert(h.named('hidePreBreak').length === 1, 'boundary: pill hidden at 06:00')
    assert(h.named('showBreak').length === 0, 'boundary: break suppressed off hours')
    assert(h.label() === 'Off hours', 'boundary: tray label Off hours')
  }

  // 2c. Late night is IN hours for an overnight window: pill then break fire.
  {
    const h = makeHarness(cfg, at(23, 0))
    h.s.reschedule()
    h.advance(610)
    const seq = h.calls.filter((c) => c.name !== 'tickPreBreak' && c.name !== 'tickBreak')
    assert(
      seq.map((c) => c.name).join(',') === 'showPreBreak,hidePreBreak,showBreak',
      `late night: pill -> hide -> break, got ${seq.map((c) => c.name).join(',')}`
    )
    assert((seq[2].arg as BreakShowPayload).mode === 'rest', 'late night: rest break fired')
    assert(seq[2].t - at(23, 0) === 600 * SEC, 'late night: rest fired on time')
  }
}

// ---------------------------------------------------------------------------
// 3. Pill show/tick/hide; cancelled by pause and by skip; hidden by break start.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 60 * SEC,
    restDurationMs: 20 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // rest due t0+60

  h.advance(30)
  assert(h.label() === '0:30', `tray countdown label, got '${h.label()}'`)
  assert(h.info() === 'Next: screen break soon', `tray info <1 min, got '${h.info()}'`)
  h.advance(15) // t0+45: pill appears
  assert(h.named('showPreBreak').length === 1, 'pill shown once at 15s out')
  assert((h.named('showPreBreak')[0].arg as PreBreakPayload).inSec === 15, 'pill inSec 15')
  h.advance(5) // ticks 14..10
  const ticks1 = h.named('tickPreBreak')
  assert(ticks1[ticks1.length - 1].arg === 10, 'pill ticked down to 10')

  h.s.pauseFor(120 * SEC) // t0+50
  assert(h.named('hidePreBreak').length === 1, 'pause cancels the pill')
  assert(h.pausedFlag() === true, 'onPauseChange(true) on pauseFor')
  assert(h.s.isPaused(), 'isPaused during pauseFor')
  assert(h.label() === 'Paused', 'tray label Paused immediately')
  h.advance(1)
  assert(h.label() === 'Paused', 'tray label Paused while paused')
  assert(h.info() === '', 'tray info empty while paused')

  h.advance(119) // t0+170: deadline elapsed -> resumed, rest re-armed for t0+230
  assert(h.pausedFlag() === false, 'onPauseChange(false) when the deadline passes')
  assert(!h.s.isPaused(), 'not paused after the deadline')

  h.advance(50) // t0+220: pill re-appeared at t0+215
  assert(h.named('showPreBreak').length === 2, 'pill re-shown for the re-armed break')
  h.s.onBreakAction('skip') // skip from the pill (no active break)
  assert(h.named('hidePreBreak').length === 2, 'skip cancels the pill')
  h.advance(20) // t0+240: would have fired at t0+230 without the skip
  assert(h.named('showBreak').length === 0, 'skipped break does not fire')

  h.advance(40) // t0+280: pill at t0+265, break fires at t0+280
  assert(h.named('showPreBreak').length === 3, 'pill for the post-skip occurrence')
  assert(h.named('hidePreBreak').length === 3, 'pill hidden when the break starts')
  const rests = h.named('showBreak')
  assert(rests.length === 1 && (rests[0].arg as BreakShowPayload).mode === 'rest', 'rest fired')
  assert(rests[0].t - t0 === 280 * SEC, 'rest fired exactly at the skip-pushed time')
  assert((rests[0].arg as BreakShowPayload).message === cfg.restMessage, 'rest message from cfg')
}

// ---------------------------------------------------------------------------
// 4. pauseUntilResumed: no deadline, only resume() clears it.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 60 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: false
  }
  const h = makeHarness(cfg, at(10, 0))
  h.s.reschedule()
  h.s.pauseUntilResumed()
  assert(h.pausedFlag() === true && h.s.isPaused(), 'paused until resumed')
  h.advance(7200) // 2 hours: far past any pauseFor-style deadline
  assert(h.s.isPaused(), 'still paused after 2 hours')
  assert(h.label() === 'Paused', 'label stays Paused')
  assert(
    h.named('showBreak').length === 0 && h.named('showPreBreak').length === 0,
    'nothing fires while paused'
  )
  h.s.resume()
  assert(h.pausedFlag() === false && !h.s.isPaused(), 'resume clears the pause')
  const resumeAt = h.now()
  h.advance(60)
  const fired = h.named('showBreak')
  assert(fired.length === 1, 'break fires after resume')
  assert(fired[0].t - resumeAt === 60 * SEC, 'timers re-armed from resume()')
}

// ---------------------------------------------------------------------------
// 5. startBreakNow: immediate show, ends the active break, long resets rest+blink,
//    and a manual break still finishes while paused.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkIntervalMs: 180 * SEC,
    blinkDurationMs: 6 * SEC,
    restIntervalMs: 420 * SEC,
    restDurationMs: 20 * SEC,
    longIntervalMs: 600 * SEC,
    longDurationMs: 60 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // blink t0+180, rest t0+420, long t0+600

  h.s.startBreakNow('rest')
  assert(h.named('showBreak').length === 1, 'manual rest shows immediately')
  assert((h.named('showBreak')[0].arg as BreakShowPayload).mode === 'rest', 'manual rest mode')
  h.advance(20) // rest ends at t0+20

  h.s.startBreakNow('long') // t0+20: resets blink -> t0+200, rest -> t0+440
  assert(
    (h.named('showBreak')[1].arg as BreakShowPayload).message === cfg.longMessage,
    'manual long message'
  )
  h.advance(10)
  assert(
    h.named('tickBreak').some((c) => c.t > t0 + 20 * SEC),
    'long break ticks'
  )

  h.s.startBreakNow('rest') // t0+30: ends the running long first
  const i = h.calls.findIndex(
    (c, idx) => c.name === 'showBreak' && idx > 0 && c.t === t0 + 30 * SEC
  )
  assert(
    i > 0 && h.calls[i - 1].name === 'endBreak' && h.calls[i - 1].t === t0 + 30 * SEC,
    'starting a break ends the active one first'
  )
  h.advance(20) // rest ends t0+50

  h.advance(160) // through t0+210
  const blinks = h.named('showBreak').filter((c) => (c.arg as BreakShowPayload).mode === 'blink')
  assert(blinks.length === 1, 'exactly one blink so far')
  // Manual long reset blink to t0+200; the manual rest at t0+30 covered it to t0+210.
  assert(blinks[0].t - t0 === 210 * SEC, 'long then rest covered blink (else t0+180 / t0+200)')

  h.advance(10) // t0+220 (blink ended at t0+216)
  h.s.pauseUntilResumed()
  h.s.startBreakNow('rest') // manual break while paused
  const manual = h.named('showBreak')
  assert(
    (manual[manual.length - 1].arg as BreakShowPayload).mode === 'rest',
    'manual rest while paused shows'
  )
  const endsBefore = h.named('endBreak').length
  h.advance(25)
  assert(h.named('endBreak').length === endsBefore + 1, 'manual break still ends while paused')
  assert(h.label() === 'Paused', 'still paused after the manual break')
  h.s.resume()
}

// ---------------------------------------------------------------------------
// 6. Postpone from the pill for a LONG break.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    restEnabled: false,
    longIntervalMs: 600 * SEC,
    longDurationMs: 60 * SEC,
    headsUpMs: 15 * SEC,
    postponeMs: 120 * SEC,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // long due t0+600

  h.advance(590) // pill for the long break appeared at t0+585
  const pill1 = h.named('showPreBreak')
  assert(
    pill1.length === 1 && (pill1[0].arg as PreBreakPayload).mode === 'long',
    'pill counts down to the long break'
  )

  h.s.onBreakAction('postpone') // no active break -> acts on the pill's long break
  assert(h.named('hidePreBreak').length === 1, 'postpone cancels the pill')
  h.advance(30) // past the original t0+600 due time
  assert(h.named('showBreak').length === 0, 'postponed long does not fire at the original time')

  h.advance(100) // t0+720 = original due t0+600 + postponeMs
  const pills = h.named('showPreBreak')
  assert(
    pills.length === 2 && (pills[1].arg as PreBreakPayload).mode === 'long',
    'pill re-shows for the postponed long'
  )
  const fired = h.named('showBreak')
  assert(
    fired.length === 1 && (fired[0].arg as BreakShowPayload).mode === 'long',
    'postponed long fires'
  )
  assert(fired[0].t - t0 === 720 * SEC, 'long fired postponeMs after its original due time')
  assert(h.named('hidePreBreak').length === 2, 'pill hidden when the long starts')
}

// ---------------------------------------------------------------------------
// 7. A rest break covers blink (DEFAULT settings): the blink due at 1200 must
//    not fire the tick the 1200-1220 rest ends; the rest pushes it to 1500.
{
  const cfg: Settings = { ...DEFAULTS }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // blink every 300s, rest due t0+1200, long far out
  h.advance(1500)
  const fires = h.named('showBreak').map((c) => ({
    mode: (c.arg as BreakShowPayload).mode,
    rel: (c.t - t0) / 1000
  }))
  const expected = [
    { mode: 'blink', rel: 300 },
    { mode: 'blink', rel: 600 },
    { mode: 'blink', rel: 900 },
    { mode: 'rest', rel: 1200 },
    { mode: 'blink', rel: 1500 } // NOT at 1220, when the rest ended
  ]
  assert(
    JSON.stringify(fires) === JSON.stringify(expected),
    `rest covers blink, got ${JSON.stringify(fires)}`
  )
}

// ---------------------------------------------------------------------------
// 8. Postpone from the pill lands AFTER the original due time even when
//    postponeMs is smaller than the time remaining (never pulls a break closer).
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 1200 * SEC,
    restDurationMs: 20 * SEC,
    headsUpMs: 300 * SEC,
    postponeMs: 60 * SEC,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // rest due t0+1200, pill from t0+900

  h.advance(960) // pill visible since t0+900; 240s still remain
  h.s.onBreakAction('postpone') // adds only 60s
  h.advance(240) // t0+1200: the original due time passes quietly
  assert(h.named('showBreak').length === 0, 'postpone never pulls the break earlier')
  h.advance(60) // t0+1260 = original due + postponeMs
  const fired = h.named('showBreak')
  assert(
    fired.length === 1 && fired[0].t - t0 === 1260 * SEC,
    'postponed rest fires at original due + postponeMs'
  )
}

// ---------------------------------------------------------------------------
// 9. longMode 'after' with longEveryBreaks 2: every second screen break fires
//    as the long, the counter resets, and the pill/tray announce the ACTUAL mode.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longMode: 'after',
    longEveryBreaks: 2,
    restIntervalMs: 120 * SEC,
    restDurationMs: 20 * SEC,
    longDurationMs: 60 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // rest slot due t0+120; nextLongAt is ignored

  h.advance(150) // rest #1 fired at t0+120 and ended; the next slot is the long
  assert(h.named('showBreak').length === 1, "'after': only the first slot fired so far")
  assert(
    h.info() === 'Next: long break in ~1 min',
    `'after' tray info says long, got '${h.info()}'`
  )

  h.advance(450) // through t0+600
  const fires = h.named('showBreak').map((c) => ({
    mode: (c.arg as BreakShowPayload).mode,
    rel: (c.t - t0) / 1000
  }))
  const expected = [
    { mode: 'rest', rel: 120 },
    { mode: 'long', rel: 240 }, // second screen break becomes the long
    { mode: 'rest', rel: 360 }, // the long reset the counter
    { mode: 'long', rel: 480 },
    { mode: 'rest', rel: 600 }
  ]
  assert(
    JSON.stringify(fires) === JSON.stringify(expected),
    `'after' cadence, got ${JSON.stringify(fires)}`
  )
  const pillModes = h.named('showPreBreak').map((c) => (c.arg as PreBreakPayload).mode)
  assert(
    JSON.stringify(pillModes) === JSON.stringify(['rest', 'long', 'rest', 'long', 'rest']),
    `'after' pill announces the slot's actual mode, got ${JSON.stringify(pillModes)}`
  )
  assert(
    (h.named('showBreak')[1].arg as BreakShowPayload).message === cfg.longMessage,
    "'after' long carries cfg.longMessage"
  )
}

// ---------------------------------------------------------------------------
// 10. postponeLimit 1: the second postpone is a no-op, the pill payload hits 0
//     postpones left, and a COMPLETED rest renews the budget.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 60 * SEC,
    restDurationMs: 20 * SEC,
    headsUpMs: 15 * SEC,
    postponeMs: 120 * SEC,
    postponeLimit: 1,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // rest due t0+60

  h.advance(50)
  assert(
    (h.named('showPreBreak')[0].arg as PreBreakPayload).postponesLeft === 1,
    'pill payload: 1 postpone left'
  )
  h.s.onBreakAction('postpone') // moves the break to t0+180
  h.advance(120) // t0+170: pill re-shown at t0+165 for the postponed occurrence
  assert(h.named('showBreak').length === 0, 'postponed rest has not fired')
  assert(
    (h.named('showPreBreak')[1].arg as PreBreakPayload).postponesLeft === 0,
    'pill payload postponesLeft hits 0'
  )

  h.s.onBreakAction('postpone') // over the limit: a no-op
  assert(h.named('hidePreBreak').length === 1, 'no-op postpone leaves the pill alone')
  h.advance(10) // t0+180
  const fired = h.named('showBreak')
  assert(
    fired.length === 1 && fired[0].t - t0 === 180 * SEC,
    'second postpone was a no-op: the break fires on time'
  )
  assert(
    (fired[0].arg as BreakShowPayload).postponesLeft === 0,
    'the budget stays spent until the break completes'
  )

  h.advance(35) // rest ended t0+200; next due t0+240
  h.s.onBreakAction('postpone') // fresh budget: moves t0+240 -> t0+360
  h.advance(150) // t0+365
  const fires = h.named('showBreak')
  assert(
    fires.length === 2 && fires[1].t - t0 === 360 * SEC,
    'postpone works again after a completed rest'
  )
}

// ---------------------------------------------------------------------------
// 11. waitWhileTyping: a due break holds while idle < 2, the pill ticks 0,
//     it fires once idle, and force-fires after 45s held.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 60 * SEC,
    restDurationMs: 20 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: false
  }

  // 11a. Held while typing; fires the tick the typing stops.
  {
    const t0 = at(10, 0)
    const h = makeHarness(cfg, t0)
    h.s.reschedule() // rest due t0+60
    h.setIdle(0) // typing
    h.advance(65)
    assert(h.named('showBreak').length === 0, 'held break does not fire while typing')
    const zeros = h.named('tickPreBreak').filter((c) => c.arg === 0)
    assert(zeros.length === 6, `held pill ticks 0 each second, got ${zeros.length}`)
    assert(h.named('hidePreBreak').length === 0, 'the hold keeps the pill up')
    h.setIdle(2)
    h.advance(1) // t0+66
    const fired = h.named('showBreak')
    assert(
      fired.length === 1 && fired[0].t - t0 === 66 * SEC,
      'held break fires once typing pauses'
    )
  }

  // 11b. Never held longer than 45s.
  {
    const t0 = at(10, 0)
    const h = makeHarness(cfg, t0)
    h.s.reschedule()
    h.setIdle(0)
    h.advance(104) // held since t0+60: 44s so far
    assert(h.named('showBreak').length === 0, 'still held at 44s')
    h.advance(1) // t0+105: 45s held
    const fired = h.named('showBreak')
    assert(fired.length === 1 && fired[0].t - t0 === 105 * SEC, 'held break force-fires after 45s')
  }
}

// ---------------------------------------------------------------------------
// 12. 'start-now' begins the pill's break immediately; without a pill it's a no-op.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkEnabled: false,
    longEnabled: false,
    restIntervalMs: 60 * SEC,
    restDurationMs: 20 * SEC,
    headsUpMs: 15 * SEC,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule()
  h.s.onBreakAction('start-now') // no pill yet
  assert(h.named('showBreak').length === 0, 'start-now without a pill is a no-op')
  h.advance(50) // pill up since t0+45
  h.s.onBreakAction('start-now')
  const fired = h.named('showBreak')
  assert(fired.length === 1 && fired[0].t - t0 === 50 * SEC, 'start-now begins the break now')
  assert((fired[0].arg as BreakShowPayload).mode === 'rest', "start-now uses the pill's mode")
  assert(h.named('hidePreBreak').length === 1, 'start-now hides the pill')
}

// ---------------------------------------------------------------------------
// 13. Posture: blink wins a same-tick collision and posture is covered 20s past
//     the blink's end so the nudges never stack; posture then fires on its own
//     with the fixed message.
{
  const cfg: Settings = {
    ...DEFAULTS,
    blinkIntervalMs: 60 * SEC,
    blinkDurationMs: 6 * SEC,
    postureEnabled: true,
    postureIntervalMs: 60 * SEC,
    postureDurationMs: 8 * SEC,
    restEnabled: false,
    longEnabled: false,
    scheduleEnabled: false
  }
  const t0 = at(10, 0)
  const h = makeHarness(cfg, t0)
  h.s.reschedule() // blink AND posture both due t0+60
  h.advance(90)
  const fires = h.named('showBreak').map((c) => ({
    mode: (c.arg as BreakShowPayload).mode,
    rel: (c.t - t0) / 1000
  }))
  const expected = [
    { mode: 'blink', rel: 60 },
    { mode: 'posture', rel: 86 } // covered 20s past the blink's end (60+6+20)
  ]
  assert(
    JSON.stringify(fires) === JSON.stringify(expected),
    `blink wins the collision, got ${JSON.stringify(fires)}`
  )
  const times = h.named('showBreak').map((c) => c.t)
  assert(new Set(times).size === times.length, 'never two breaks in one tick')
  const posture = h.named('showBreak')[1].arg as BreakShowPayload
  assert(posture.message === 'Sit tall and relax your shoulders.', 'posture message')
  assert(posture.durationSec === 8, 'posture durationSec')
  assert(h.named('tickBreak').length === 0, 'nudges (blink/posture) never tick')
}

console.log('scheduler self-check OK')
