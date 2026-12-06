ALTER TABLE "AiTokenUsage" ALTER COLUMN "usageDay" SET DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
CREATE FUNCTION lumikids_ai_usage_day() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."usageDay" := (NEW."createdAt" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "AiTokenUsage_calendar_day" BEFORE INSERT OR UPDATE OF "createdAt" ON "AiTokenUsage"
FOR EACH ROW EXECUTE FUNCTION lumikids_ai_usage_day();
