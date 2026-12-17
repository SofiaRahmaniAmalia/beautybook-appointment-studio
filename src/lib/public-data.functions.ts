import { createServerFn } from "@tanstack/react-start";

import { createPublicClient } from "./public-data.server";

export const getServices = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, description, category, duration_minutes, price")
    .eq("is_active", true)
    .order("category")
    .order("name");
  if (error) {
    console.error(error);
    throw new Error("Gagal memuat layanan");
  }
  return data;
});

export const getBusinessHours = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await createPublicClient()
    .from("business_hours")
    .select("day_of_week, is_open, open_time, close_time")
    .order("day_of_week");
  if (error) {
    console.error(error);
    throw new Error("Gagal memuat jadwal");
  }
  return data;
});
