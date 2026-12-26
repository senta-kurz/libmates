/**
 * Study seats whose table was taken out of the library to free up the room. The rows stay in the database (old
 * sessions point to them) but the library no longer shows them and nobody can take them. A seat's table is
 * index y * 4 + x in src/components/library/room.tsx, so study-NN is table NN - 1.
 */
export const RETIRED_SEAT_IDS = ["study-02", "study-03", "study-09"];

export const isRetiredSeat = (seatId: string) =>
  RETIRED_SEAT_IDS.includes(seatId);
