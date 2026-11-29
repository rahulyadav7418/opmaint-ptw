
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "./models/index.js";

const demoUsers = [
  {
    name: "Demo Requester",
    email: "requester@opmaint.demo",
    role: "REQUESTER",
  },
  {
    name: "Demo Area Owner",
    email: "owner@opmaint.demo",
    role: "AREA_OWNER",
  },
  {
    name: "Demo Safety Officer",
    email: "safety@opmaint.demo",
    role: "SAFETY_OFFICER",
  },
  {
    name: "Demo Admin",
    email: "admin@opmaint.demo",
    role: "ADMIN",
  },
];

async function seedDemoUsers() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from server/.env");
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("URI format valid:", /^mongodb(\+srv)?:\/\//.test(process.env.MONGODB_URI));
    console.log("Connected to MongoDB");

    const passwordHash = await bcrypt.hash("Opmaint@2026", 12);

    for (const user of demoUsers) {
      const result = await User.updateOne(
        { email: user.email },
        {
          $setOnInsert: {
            ...user,
            passwordHash,
            assignedAreaIds: [],
            active: true,
          },
        },
        { upsert: true }
      );

      console.log(
        result.upsertedCount
          ? `Created: ${user.email}`
          : `Already exists, preserved: ${user.email}`
      );
    }

    console.log("Demo user setup completed.");
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedDemoUsers();