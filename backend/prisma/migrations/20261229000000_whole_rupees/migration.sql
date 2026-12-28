-- The ten BIGINT fields formerly represented hundredths of a rupee.
-- Refuse a lossy migration, including for paid refunds and historical entries.
-- Convert both refund columns together to preserve the amount <= contributed constraint.
DO $whole_pkr$
BEGIN
  LOCK TABLE biradaris, funds, welfare_donations, welfare_cases, welfare_payments,
             campaigns, campaign_gifts, campaign_refunds IN SHARE ROW EXCLUSIVE MODE;

  IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'funds'::regclass
             AND attname = 'balance' AND col_description(attrelid, attnum) = 'Whole PKR') THEN
    RAISE EXCEPTION 'Amounts are already in whole rupees';
  END IF;

  IF EXISTS (SELECT 1 FROM biradaris WHERE "approvalLimit" % 100 <> 0)
     OR EXISTS (SELECT 1 FROM funds WHERE balance % 100 <> 0)
     OR EXISTS (SELECT 1 FROM welfare_donations WHERE amount % 100 <> 0)
     OR EXISTS (SELECT 1 FROM welfare_cases WHERE amount % 100 <> 0)
     OR EXISTS (SELECT 1 FROM welfare_payments WHERE amount % 100 <> 0)
     OR EXISTS (SELECT 1 FROM campaigns WHERE target % 100 <> 0 OR unused % 100 <> 0)
     OR EXISTS (SELECT 1 FROM campaign_gifts WHERE amount % 100 <> 0)
     OR EXISTS (SELECT 1 FROM campaign_refunds WHERE amount % 100 <> 0 OR contributed % 100 <> 0)
  THEN
    RAISE EXCEPTION 'A fractional rupee amount requires reconciliation. No amounts were converted.';
  END IF;

  UPDATE biradaris SET "approvalLimit" = "approvalLimit" / 100 WHERE "approvalLimit" > 0;
  UPDATE funds SET balance = balance / 100 WHERE balance > 0;
  UPDATE welfare_donations SET amount = amount / 100;
  UPDATE welfare_cases SET amount = amount / 100;
  UPDATE welfare_payments SET amount = amount / 100;
  UPDATE campaigns SET target = target / 100, unused = unused / 100;
  UPDATE campaign_gifts SET amount = amount / 100;
  UPDATE campaign_refunds SET amount = amount / 100, contributed = contributed / 100;

  COMMENT ON COLUMN biradaris."approvalLimit" IS 'Whole PKR';
  COMMENT ON COLUMN campaign_gifts."amount" IS 'Whole PKR';
  COMMENT ON COLUMN campaign_refunds."amount" IS 'Whole PKR';
  COMMENT ON COLUMN campaign_refunds."contributed" IS 'Whole PKR';
  COMMENT ON COLUMN campaigns."target" IS 'Whole PKR';
  COMMENT ON COLUMN campaigns."unused" IS 'Whole PKR';
  COMMENT ON COLUMN funds."balance" IS 'Whole PKR';
  COMMENT ON COLUMN welfare_cases."amount" IS 'Whole PKR';
  COMMENT ON COLUMN welfare_donations."amount" IS 'Whole PKR';
  COMMENT ON COLUMN welfare_payments."amount" IS 'Whole PKR';
END
$whole_pkr$;
