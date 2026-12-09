CREATE TABLE IF NOT EXISTS "Admin_Audit_Log" (
    "ID" SERIAL NOT NULL,
    "ID_Admin" INTEGER NOT NULL,
    "Action" TEXT NOT NULL,
    "Entity_Type" TEXT NOT NULL,
    "Entity_ID" INTEGER,
    "Detail" TEXT,
    "Created_At" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Admin_Audit_Log_pkey" PRIMARY KEY ("ID")
);

CREATE INDEX IF NOT EXISTS "Admin_Audit_Log_Created_At_idx" ON "Admin_Audit_Log"("Created_At");

CREATE INDEX IF NOT EXISTS "Admin_Audit_Log_Action_Created_At_idx" ON "Admin_Audit_Log"("Action", "Created_At");

CREATE INDEX IF NOT EXISTS "Admin_Audit_Log_ID_Admin_idx" ON "Admin_Audit_Log"("ID_Admin");

CREATE TABLE "Club_Setting" (
    "ID" SERIAL NOT NULL,
    "ID_Club" INTEGER NOT NULL,
    "Section" TEXT NOT NULL,
    "Data" JSONB NOT NULL,
    "Updated_At" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Club_Setting_pkey" PRIMARY KEY ("ID")
);

CREATE UNIQUE INDEX "Club_Setting_ID_Club_Section_key" ON "Club_Setting"("ID_Club", "Section");