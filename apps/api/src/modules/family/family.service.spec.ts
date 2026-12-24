import { SHARING_CONSENT_VERSION, SHARING_CONSENT_SCOPE } from '@lumikids/shared';
import { FamilyService } from './family.service.js';

const actor = { userId: 'guardian' } as never;
const join = {
  childId: 'kid',
  code: 'k7mq2-hxapd',
  consentAccepted: true,
  consentVersion: SHARING_CONSENT_VERSION,
};
function setup() {
  const row = {
    childId: 'kid',
    status: 'ACTIVE',
    enrollments: [] as object[],
    joinRequests: [{ guardianId: 'other' }],
  };
  const invite = { classId: 'room', inviteId: 'i', useCount: 1, maxUses: 2 };
  const repo = {
    findChild: vi.fn().mockResolvedValue(row),
    updateChild: vi.fn(),
    findUsableInvite: vi.fn().mockResolvedValue(invite),
    hasPendingRequest: vi.fn().mockResolvedValue(false),
    createJoinRequest: vi.fn().mockResolvedValue('request'),
    leaveClass: vi.fn(),
    renewConsent: vi.fn(),
  };
  const auth = {
    issueFirstHomeCode: vi.fn().mockResolvedValue({ code: 'K7MQ-2HXA', issuedAt: new Date(0) }),
    issueLoginCode: vi.fn().mockResolvedValue({ code: 'K7MQ-2HXA', issuedAt: new Date(0) }),
  };
  const service = new FamilyService(
    repo as never,
    {} as never,
    {} as never,
    {} as never,
    auth as never,
    { inviteSecret: 'fixture' } as never,
  );
  service.now = () => new Date(0);
  return { service, repo, row, invite, auth };
}
describe('Family ownership and consent', () => {
  it.each(['teacherNotes', 'childLoginLock', 'activities', 'issueLoginCode', 'leaveClass'] as const)(
    'rejects unrelated guardian before %s',
    async (operation) => {
      const { service, repo } = setup();
      repo.findChild.mockResolvedValue(null);
      await expect(service[operation](actor, 'kid')).rejects.toMatchObject({
        publicCode: 'FAMILY_CHILD_NOT_FOUND',
      });
      expect(repo.findChild).toHaveBeenCalledWith('guardian', 'kid');
    },
  );
  it('does not update unrelated child', async () => {
    const { service, repo } = setup();
    repo.findChild.mockResolvedValue(null);
    await expect(service.updateChild(actor, 'kid', {} as never)).rejects.toMatchObject({
      publicCode: 'FAMILY_CHILD_NOT_FOUND',
    });
    expect(repo.updateChild).not.toHaveBeenCalled();
  });
  it('uses the conditional insert for first play and never replaces a code', async () => {
    const { service, auth } = setup();
    await expect(service.issueLoginCode(actor, 'kid', true)).resolves.toMatchObject({ childId: 'kid' });
    expect(auth.issueFirstHomeCode).toHaveBeenCalledWith('kid', 'guardian');
    expect(auth.issueLoginCode).not.toHaveBeenCalled();
  });
  it('issues a code for an active child at home with guardian audit context', async () => {
    const { service, auth } = setup();
    await expect(service.issueLoginCode(actor, 'kid')).resolves.toMatchObject({
      childId: 'kid',
      code: 'K7MQ-2HXA',
    });
    expect(auth.issueLoginCode).toHaveBeenCalledWith('kid', {
      actorUserId: 'guardian',
      detail: { channel: 'GUARDIAN' },
    });
  });
  it.each(['CHILD_DISABLED', 'FAMILY_CHILD_CLASS_MANAGED'])(
    'blocks code issuance for %s',
    async (publicCode) => {
      const { service, row, auth } = setup();
      if (publicCode === 'CHILD_DISABLED') row.status = 'DISABLED';
      else row.enrollments.push({});
      await expect(service.issueLoginCode(actor, 'kid')).rejects.toMatchObject({ publicCode });
      expect(auth.issueLoginCode).not.toHaveBeenCalled();
    },
  );
  it.each(['missing', 'obsolete', 'quota', 'pending', 'race', 'revoked', 'disabled', 'enrolled'])(
    'rejects join when %s',
    async (mode) => {
      const { service, repo, row, invite } = setup();
      const input = { ...join };
      if (mode === 'missing') input.consentAccepted = false;
      if (mode === 'obsolete') Object.assign(input, { consentVersion: 'old' });
      if (mode === 'quota') invite.useCount = 2;
      if (mode === 'pending') repo.hasPendingRequest.mockResolvedValue(true);
      if (mode === 'race') repo.createJoinRequest.mockRejectedValue({ code: 'P2002' });
      if (mode === 'revoked') repo.createJoinRequest.mockResolvedValue(null);
      if (mode === 'disabled') row.status = 'DISABLED';
      if (mode === 'enrolled') row.enrollments.push({});
      const publicCode = (
        {
          missing: 'CONSENT_REQUIRED',
          obsolete: 'CONSENT_REQUIRED',
          quota: 'INVITE_INVALID',
          pending: 'JOIN_REQUEST_PENDING',
          race: 'JOIN_REQUEST_PENDING',
          revoked: 'INVITE_INVALID',
          disabled: 'CHILD_DISABLED',
          enrolled: 'CHILD_HAS_CLASS',
        } as Record<string, string>
      )[mode];
      await expect(service.requestJoin(actor, input as never)).rejects.toMatchObject({ publicCode });
      expect(repo.createJoinRequest).toHaveBeenCalledTimes(['race', 'revoked'].includes(mode) ? 1 : 0);
    },
  );
  it('records scope at the last available use and hides other guardians’ requests', async () => {
    const { service, repo } = setup();
    await expect(service.requestJoin(actor, join as never)).resolves.toMatchObject({
      childId: 'kid',
      joinRequests: [],
    });
    expect(repo.createJoinRequest).toHaveBeenCalledWith({
      childId: 'kid',
      guardianId: 'guardian',
      classId: 'room',
      inviteId: 'i',
      consentVersion: SHARING_CONSENT_VERSION,
      consentScope: [...SHARING_CONSENT_SCOPE],
      consentedAt: new Date(0),
    });
  });
  it('rejects withdrawal and renewal for a school-managed enrollment', async () => {
    const { service, row } = setup();
    row.enrollments.push({});
    await expect(service.leaveClass(actor, 'kid')).rejects.toMatchObject({
      publicCode: 'NOT_FAMILY_ENROLLMENT',
    });
    await expect(service.renewConsent(actor, 'kid', 'e')).rejects.toMatchObject({
      publicCode: 'NOT_FAMILY_ENROLLMENT',
    });
  });
});
