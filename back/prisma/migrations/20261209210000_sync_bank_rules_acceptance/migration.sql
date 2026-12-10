DO $$
BEGIN
    CREATE TYPE "RuleAcceptanceScope" AS ENUM ('Ninguno', 'Todos', 'Clientes', 'Emprendedores');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "Bank_Holder" TEXT;
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "Bank_CBU" TEXT;
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "Bank_Alias" TEXT;

ALTER TABLE "Platform_Rules" ADD COLUMN IF NOT EXISTS "Acceptance_Scope" "RuleAcceptanceScope" NOT NULL DEFAULT 'Ninguno';

CREATE TABLE IF NOT EXISTS "Terms_Acceptance" (
    "ID" SERIAL NOT NULL,
    "Account_Type" TEXT NOT NULL,
    "ID_Account" INTEGER NOT NULL,
    "ID_Platform_Rule" INTEGER NOT NULL,
    "Rule_Version" TEXT NOT NULL,
    "Accepted_At" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Terms_Acceptance_pkey" PRIMARY KEY ("ID")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Terms_Acceptance_Account_Type_ID_Account_ID_Platform_Rule_key" ON "Terms_Acceptance"("Account_Type", "ID_Account", "ID_Platform_Rule");