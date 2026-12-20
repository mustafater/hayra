-- CreateTable
CREATE TABLE "Escrow" (
    "id" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "donor" TEXT NOT NULL,
    "campaign" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "contract" TEXT NOT NULL,
    "encrypted" TEXT NOT NULL,
    "consent" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "due" TIMESTAMP(3),
    "expires" TIMESTAMP(3),
    "appeal" TIMESTAMP(3),
    "proof" TEXT,
    "report" TEXT,
    "ledger" INTEGER NOT NULL DEFAULT 0,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Escrow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EscrowOp" (
    "hash" TEXT NOT NULL,
    "escrowId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "encrypted" TEXT,
    "commitment" TEXT,
    "expires" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'prepared',
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscrowOp_pkey" PRIMARY KEY ("hash")
);

-- CreateTable
CREATE TABLE "EscrowNotice" (
    "id" TEXT NOT NULL,
    "escrowId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent" TIMESTAMP(3),
    "retry" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscrowNotice_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "Escrow_owner_created_idx" ON "Escrow"("owner", "created");

-- CreateIndex
CREATE INDEX "EscrowOp_escrowId_created_idx" ON "EscrowOp"("escrowId", "created");

-- CreateIndex
CREATE INDEX "EscrowNotice_sent_retry_idx" ON "EscrowNotice"("sent", "retry");
-- AddForeignKey
ALTER TABLE "EscrowOp" ADD CONSTRAINT "EscrowOp_escrowId_fkey" FOREIGN KEY ("escrowId") REFERENCES "Escrow"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EscrowNotice" ADD CONSTRAINT "EscrowNotice_escrowId_fkey" FOREIGN KEY ("escrowId") REFERENCES "Escrow"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
