-- Chỉ số 49: setting the clock to an o'clock time.
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CLOCK_TIME';
ALTER TYPE "InteractionEventType" ADD VALUE IF NOT EXISTS 'SET_CLOCK';
