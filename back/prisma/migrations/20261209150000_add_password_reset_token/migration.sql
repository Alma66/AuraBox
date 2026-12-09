CREATE TABLE "Password_Reset_Token" (
    "ID" SERIAL NOT NULL,
    "Account_Type" TEXT NOT NULL,
    "ID_Account" INTEGER NOT NULL,
    "Token_Hash" TEXT NOT NULL,
    "Expires_At" TIMESTAMP(3) NOT NULL,
    "Used_At" TIMESTAMP(3),
    "Created_At" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Password_Reset_Token_pkey" PRIMARY KEY ("ID")
);

CREATE UNIQUE INDEX "Password_Reset_Token_Token_Hash_key" ON "Password_Reset_Token"("Token_Hash");

CREATE INDEX "Password_Reset_Token_Account_Type_ID_Account_idx" ON "Password_Reset_Token"("Account_Type", "ID_Account");