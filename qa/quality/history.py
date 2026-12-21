"""Read-only audit of dev first-parent changes and GitHub Actions history."""
import json
import subprocess
from datetime import datetime, timedelta, timezone

VN = timezone(timedelta(hours=7))
REPO = 'repos/{owner}/{repo}'


def run(*args):
    return subprocess.check_output(args, text=True).strip()


def pages(path, key=None):
    data = json.loads(run('gh', 'api', '--paginate', '--slurp', REPO + path))
    return [row for page in data for row in (page[key] if key else page)]


def timestamp(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00')).astimezone(VN)


def reviewed(pr):
    return any(
        r['author'] and pr['author'] and r['author']['__typename'] == 'User'
        and r['author']['login'] != pr['author']['login']
        and r['state'] in ('APPROVED', 'CHANGES_REQUESTED')
        and r['submittedAt'] and timestamp(r['submittedAt']) <= timestamp(pr['mergedAt'])
        for r in pr['reviews']['nodes']
    )


def pulls():
    query = """query($owner:String!, $repo:String!, $endCursor:String) {
      repository(owner:$owner, name:$repo) {
        pullRequests(first:40, after:$endCursor, baseRefName:"dev", states:MERGED) {
          pageInfo {hasNextPage endCursor}
          nodes {number mergedAt mergeCommit{oid} author{login}
                 reviews(first:100){totalCount nodes{author{login __typename} state submittedAt}}}
        }
      }
    }"""
    result = json.loads(run('gh', 'api', 'graphql', '--paginate', '--slurp',
                            '-F', 'owner={owner}', '-F', 'repo={repo}', '-f', 'query=' + query))
    for page in result:
        for pr in page['data']['repository']['pullRequests']['nodes']:
            if pr['reviews']['totalCount'] > len(pr['reviews']['nodes']):
                raise ValueError(f"Incomplete review history for PR {pr['number']}")
            if pr['mergeCommit']:
                yield pr['mergeCommit']['oid'], pr


def ratio(n, total):
    return f'{n}/{total} ({n/total:.2%})' if total else 'N/A'


def main():
    head = run('gh', 'api', REPO + '/commits/dev', '--jq', '.sha')
    if run('git', 'rev-parse', 'origin/dev') != head or run('git', 'rev-parse', '--is-shallow-repository') != 'false':
        raise SystemExit('Fetch the complete origin/dev history before counting changes.')
    changes = run('git', 'rev-list', '--first-parent', head).splitlines()
    prs = dict(pulls())
    merged = [prs[sha] for sha in changes if sha in prs]
    checked = [p for p in merged if reviewed(p)]
    weeks = {timestamp(t).strftime('%G-W%V') for t in run(
        'git', 'log', '--no-merges', '--format=%cI', head).splitlines()}
    runs = pages('/actions/workflows/ci.yml/runs?per_page=100', 'workflow_runs')
    if len(runs) != int(run('gh', 'api', REPO + '/actions/workflows/ci.yml/runs?per_page=1',
                            '--jq', '.total_count')):
        raise SystemExit('Run history is incomplete or changed during the audit. Retry.')
    success = sum(r['conclusion'] == 'success' for r in runs)
    failed = sum(r['conclusion'] == 'failure' for r in runs)
    cancelled = sum(r['conclusion'] == 'cancelled' for r in runs)
    print('# GitHub ·', datetime.now(VN).isoformat(timespec='seconds'), '· dev', head[:7])
    print('\n- Tuần ISO có commit ngoài merge (UTC+7):', ', '.join(sorted(weeks)))
    print('- Thay đổi trên dev có PR:', ratio(len(merged), len(changes)))
    print('- Thay đổi có review độc lập:', ratio(len(checked), len(changes)))
    print('- PR đủ điều kiện:', ', '.join('#' + str(p['number']) for p in checked) or 'Không có')
    print('- CI xanh (success / (success + failure)):', ratio(success, success + failed))
    print('- Hủy:', cancelled, '· Khác hoặc đang chạy:', len(runs)-success-failed-cancelled)
    print('- CI xanh trên toàn bộ run:', ratio(success, len(runs)))
    print('\n| Deployment | SHA | Kết quả | Commit → success (giây) | ≤900s |')
    print('|---|---|---|---:|---|')
    for deployment in pages('/deployments?environment=staging&per_page=100'):
        statuses = pages(f"/deployments/{deployment['id']}/statuses?per_page=100")
        done = [s for s in statuses if s['state'] == 'success']
        elapsed, target = '—', '—'
        state = statuses[0]['state'] if statuses else 'unknown'
        if done:
            state = 'success'
            start = timestamp(run('gh', 'api', REPO + '/commits/' + deployment['sha'],
                                  '--jq', '.commit.committer.date'))
            elapsed = int((min(timestamp(s['created_at']) for s in done) - start).total_seconds())
            target = 'Đạt' if 0 <= elapsed <= 900 else 'Kiểm tra'
        print(f"| {deployment['id']} | {deployment['sha'][:7]} | {state} | {elapsed} | {target} |")


if __name__ == '__main__':
    main()
