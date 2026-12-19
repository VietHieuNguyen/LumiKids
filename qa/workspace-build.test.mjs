import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';

for (const script of ['build', 'typecheck']) {
  test(`${script} schedules dependency builds only through Turbo`, () => {
    const plan = execFileSync('pnpm', ['run', '--silent', script, '--dry=json'], {
      encoding: 'utf8',
    });
    const { tasks } = JSON.parse(plan);
    for (const app of ['api', 'web']) {
      const task = tasks.find(t => t.package === app && t.command !== '<NONEXISTENT>');
      assert.ok(task, `Missing ${app} task`);
      assert.ok(task.dependencies.includes('@lumikids/shared#build'));
      if (app === 'api') assert.ok(task.dependencies.includes('@lumikids/ai-client#build'));
      // Another tsc writing dist while the other app reads declarations is unsafe.
      assert.doesNotMatch(task.command, /--filter\s+@lumikids\/\S+\s+(?:run\s+)?build\b/);
    }
    if (script === 'typecheck') {
      for (const lib of ['shared', 'ai-client']) {
        assert.ok(tasks.some(t => t.taskId === `@lumikids/${lib}#typecheck`));
      }
    }
  });
}
