import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("agency_settings", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  tagline: text("tagline").notNull().default("Distinctive spaces. Exceptional living."),
});
export const listings = sqliteTable("listings", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  location: text("location").notNull(),
  type: text("type").notNull(),
  purpose: text("purpose").notNull(),
  price: integer("price").notNull(),
  beds: integer("beds").notNull().default(0),
  baths: integer("baths").notNull().default(0),
  area: integer("area").notNull().default(0),
  description: text("description").notNull(),
  featured: integer("featured").notNull().default(0),
  status: text("status").notNull().default("Published"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
export const photos = sqliteTable("listing_photos", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").notNull().references(() => listings.id, {onDelete: "cascade"}),
  url: text("url").notNull(),
  position: integer("position").notNull(),
});
