-- Support basket-level confirmation for QUANTITY (CS 42) games.
ALTER TYPE "InteractionEventType" ADD VALUE IF NOT EXISTS 'CONFIRM_QUANTITY_BASKET';
