test -f .lumikids-isolated-review || exit 1
cd apps/api
sed "s/app.listen(config.port)/app.listen(config.port, '127.0.0.1')/" dist/main.js >dist/local-main.js
exec node dist/local-main.js
