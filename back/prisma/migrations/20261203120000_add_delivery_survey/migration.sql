CREATE TABLE "Delivery_Survey" (
    "ID" SERIAL NOT NULL,
    "ID_Shipment" INTEGER NOT NULL,
    "ID_User" INTEGER NOT NULL,
    "ID_Club" INTEGER NOT NULL,
    "Overall_Rating" INTEGER NOT NULL,
    "Products_Rating" INTEGER NOT NULL,
    "Packaging_Rating" INTEGER NOT NULL,
    "On_Time" BOOLEAN NOT NULL,
    "Would_Recommend" BOOLEAN NOT NULL,
    "Comment" TEXT,
    "Created_At" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Delivery_Survey_pkey" PRIMARY KEY ("ID")
);

CREATE UNIQUE INDEX "Delivery_Survey_ID_Shipment_key" ON "Delivery_Survey"("ID_Shipment");

CREATE INDEX "Delivery_Survey_ID_Club_Created_At_idx" ON "Delivery_Survey"("ID_Club", "Created_At");

CREATE INDEX "Delivery_Survey_ID_User_idx" ON "Delivery_Survey"("ID_User");