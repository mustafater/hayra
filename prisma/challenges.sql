-- CreateTable
CREATE TABLE "ChainEvent" (
    "id" TEXT NOT NULL,
    "contract" TEXT NOT NULL,
    "ledger" INTEGER NOT NULL,
    "escrowId" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainCursor" (
    "contract" TEXT NOT NULL,
    "cursor" TEXT NOT NULL,
    "ledger" INTEGER NOT NULL,
    "updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainCursor_pkey" PRIMARY KEY ("contract")
);

-- CreateTable
CREATE TABLE "HealthSample" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" INTEGER NOT NULL,
    "ms" INTEGER NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HealthSample_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "wallet" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "ease" INTEGER NOT NULL,
    "notes" TEXT NOT NULL,
    "consent" BOOLEAN NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "commit" TEXT,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewEvidence" (
    "item" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewEvidence_pkey" PRIMARY KEY ("item")
);

-- CreateIndex
CREATE INDEX "ChainEvent_contract_ledger_idx" ON "ChainEvent"("contract", "ledger");

-- CreateIndex
CREATE INDEX "ChainEvent_escrowId_ledger_idx" ON "ChainEvent"("escrowId", "ledger");

-- CreateIndex
CREATE INDEX "HealthSample_kind_created_idx" ON "HealthSample"("kind", "created");

-- CreateIndex
CREATE INDEX "HealthSample_created_idx" ON "HealthSample"("created");

-- CreateIndex
CREATE INDEX "Feedback_wallet_idx" ON "Feedback"("wallet");
