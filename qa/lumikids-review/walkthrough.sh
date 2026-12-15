set -eu
test -f .lumikids-isolated-review || { echo "Use qa/lumikids-review/run.sh"; exit 1; }
: "${UAT_PASSWORD:?}" "${UAT_ADMIN_PASSWORD:?}"
mkdir -p logs evidence
act(){ node actions.cjs "$1" >logs/"$1".http 2>&1; }
extra(){ node more.cjs "$1" >logs/"$1".http 2>&1; }
cap(){ node capture.cjs "$1" >logs/"$1".log 2>&1; }
act play
act notes
extra prepare
extra lock
(cap lock; extra unlock; cap unlock) &
(cap child; cap decision; cap after; act timed; sleep 14; cap play; node clock.cjs >logs/clock.log 2>&1) &
(cap teacher) &
(cap admin) &
(cap guardian; cap public) &
wait
cap review
extra approve
cap finish
extra combined
cap result
cap family
node lifecycle.cjs before >logs/before.http 2>&1
cap old
node lifecycle.cjs after >logs/after.http 2>&1
cap new
cap end
if grep -EH 'FAIL |PAGE ERROR|HTTP [45]' logs/*.log; then exit 1; fi
test "$(find evidence -name '*.png' | wc -l)" -eq 100
