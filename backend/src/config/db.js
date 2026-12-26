import mongoose from "mongoose";
import { env } from "./env.js";
import Event from "../models/Event.js";
import PosterUpload from "../models/PosterUpload.js";
import Report from "../models/Report.js";
import { migrateLegacyEventPublishingStatuses } from "../services/event-migration.service.js";

/**
 * Email is required for new registrations and phone is optional. Partial
 * unique indexes allow legacy records to omit a contact while preventing
 * duplicate email addresses and phone numbers.
 */
async function ensureOptionalContactIndex(field) {
  const collection = mongoose.connection.collection("users");
  let indexes = [];

  try {
    indexes = await collection.indexes();
  } catch (error) {
    if (error.code !== 26 && error.codeName !== "NamespaceNotFound") throw error;
  }

  const current = indexes.find(
    (index) => Object.keys(index.key).length === 1 && index.key[field] === 1,
  );
  const isCorrect =
    current?.unique === true &&
    current.partialFilterExpression?.[field]?.$type === "string";

  if (isCorrect) return;

  if (current) await collection.dropIndex(current.name);

  await collection.createIndex(
    { [field]: 1 },
    {
      name: `${field}_1`,
      unique: true,
      partialFilterExpression: { [field]: { $type: "string" } },
    },
  );
}

async function ensureReportIndexes() {
  try {
    await Report.createIndexes();
  } catch (error) {
    // Legacy duplicate open reports must not prevent the backend from starting.
    // Existing report data is preserved and the service-level duplicate check
    // still blocks new duplicate reports.
    if (error?.code !== 11000) throw error;
    console.warn(
      "Report unique index skipped because duplicate open reports already exist; existing reports were kept.",
    );
  }
}

export async function connectDB() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  await ensureOptionalContactIndex("email");
  await ensureOptionalContactIndex("phone");
  await mongoose.connection.collection("users").createIndex({ accountStatus: 1 });
  await Event.createIndexes();
  const migration = await migrateLegacyEventPublishingStatuses();
  await PosterUpload.createIndexes();
  await ensureReportIndexes();
  if (migration.published > 0 || migration.hidden > 0) {
    console.log(
      `Migrated legacy event publishing statuses: ${migration.published} published, ${migration.hidden} hidden.`,
    );
  }
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
