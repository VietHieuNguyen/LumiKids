-- Disposable database only. Verify a legacy insert without requestKey before and after upgrading.
INSERT INTO "User" ("userId","fullName",email,phone,address,"passwordHash","updatedAt")
VALUES (gen_random_uuid(),'Lab','fixture@example.invalid','','','disabled',now()) RETURNING "userId" AS uid \gset
INSERT INTO "Child" ("childId","fullName",dob,gender,"updatedAt")
VALUES (gen_random_uuid(),'synthetic','synthetic','FEMALE',now()) RETURNING "childId" AS cid \gset
INSERT INTO "ActivityAssignment" ("assignmentId",source,title,"createdBy","opensAt","targetType","targetLabel","updatedAt")
VALUES (gen_random_uuid(),'GUARDIAN','Lab',:'uid',now()-interval '1 day','CHILDREN','Lab',now()) RETURNING "assignmentId" AS aid \gset
INSERT INTO "ActivityRecipient" ("recipientId","assignmentId","childId")
VALUES (gen_random_uuid(),:'aid',:'cid') RETURNING "recipientId" AS rid \gset
INSERT INTO "ReplayRequest" ("requestId","recipientId") VALUES (gen_random_uuid(),:'rid');
