import type { PmsRepository } from "@/lib/pms/types";

let _mock: PmsRepository | undefined;

function getMockRepository(): PmsRepository {
  if (!_mock) {
    const { MockPmsRepository } = require("@/lib/pms/mock-repository");
    _mock = new MockPmsRepository() as PmsRepository;
  }
  return _mock!;
}

function getNeonRepository(): PmsRepository {
  const hotelId = process.env.HOTEL_ID;
  if (!hotelId) throw new Error("Missing HOTEL_ID environment variable.");
  const { NeonPmsRepository } = require("@/lib/pms/neon-repository");
  return new NeonPmsRepository(hotelId);
}

export function getPmsRepository(): PmsRepository {
  const mode = process.env.PMS_DATA_MODE ?? "mock";
  if (mode === "neon") return getNeonRepository();
  return getMockRepository();
}
