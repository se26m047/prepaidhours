-- US-06: Der Stundensatz ist fix, sobald ein Paket bestätigt ist (Status nicht mehr requested).
-- Die Rechnung ist dann schon draußen. Der Trigger greift auch, wenn der Code einen Fehler hat.
CREATE FUNCTION package_rate_locked() RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'requested' AND NEW.hourly_rate_cents IS DISTINCT FROM OLD.hourly_rate_cents THEN
    RAISE EXCEPTION 'Der Stundensatz eines bestätigten Pakets kann nicht geändert werden'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER package_rate_locked
  BEFORE UPDATE OF hourly_rate_cents ON package
  FOR EACH ROW EXECUTE FUNCTION package_rate_locked();
