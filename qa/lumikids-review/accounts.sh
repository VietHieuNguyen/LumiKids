set -eu
test -f .lumikids-isolated-review || { echo "Use qa/lumikids-review/run.sh"; exit 1; }
cd apps/api
test "$(grep '^DATABASE_URL=' .env)" = 'DATABASE_URL=postgresql://postgres:local_6813@127.0.0.1:55349/lumi_preview_test'
export SEED_ADMIN_PASSWORD=${UAT_ADMIN_PASSWORD:?} SEED_CHILD_PASSWORD=$(openssl rand -hex 24) SEED_TEACHER_PASSWORD=${UAT_PASSWORD:?} SEED_GUARDIAN_PASSWORD=$UAT_PASSWORD
sed -e "s|/lumikids_db|/lumi_preview_test|g;s|teacher1@|hieunguyen@|g;s|guardian1@|viethieu@|g;s|Giáo viên test 1|Nguyễn Hiếu|g;s|Người giám hộ test 1|Nguyễn Việt Hiếu|g" dist/modules/auth/seed-development.js >dist/modules/auth/seed-local-review.js
node dist/modules/auth/seed-local-review.js
