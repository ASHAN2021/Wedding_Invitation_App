import { describe, expect, it } from "vitest";

import { directionsUrl, isGoogleMapsUrl, isShortMapsLink, parseMapsUrl } from "@/lib/maps";

describe("parseMapsUrl", () => {
  it("prefers the place pin (!3d!4d) over the map centre (@)", () => {
    const url =
      "https://www.google.com/maps/place/Cinnamon+Grand/@6.9180,79.8480,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d6.917512!4d79.848361";
    expect(parseMapsUrl(url)).toEqual({ lat: 6.917512, lng: 79.848361 });
  });

  it("reads @lat,lng", () => {
    expect(parseMapsUrl("https://www.google.com/maps/@7.2906,80.6337,15z")).toEqual({
      lat: 7.2906,
      lng: 80.6337,
    });
  });

  it("reads q=, ll= and destination=", () => {
    expect(parseMapsUrl("https://maps.google.com/?q=6.9271,79.8612")).toEqual({
      lat: 6.9271,
      lng: 79.8612,
    });
    expect(parseMapsUrl("https://maps.google.com/?ll=-33.86,151.2")).toEqual({
      lat: -33.86,
      lng: 151.2,
    });
    expect(parseMapsUrl("https://www.google.com/maps/dir/?api=1&destination=6.9%2C79.8")).toEqual({
      lat: 6.9,
      lng: 79.8,
    });
  });

  it("reads plain coordinates", () => {
    expect(parseMapsUrl(" 6.9271, 79.8612 ")).toEqual({ lat: 6.9271, lng: 79.8612 });
  });

  it("returns null without usable coordinates", () => {
    expect(parseMapsUrl("https://maps.app.goo.gl/abc123")).toBeNull();
    expect(parseMapsUrl("https://www.google.com/maps/@95,79,15z")).toBeNull(); // out of range
    expect(parseMapsUrl("https://www.google.com/maps/@0,0,3z")).toBeNull(); // null island
    expect(parseMapsUrl("")).toBeNull();
  });
});

describe("maps link checks", () => {
  it("recognises short links", () => {
    expect(isShortMapsLink("https://maps.app.goo.gl/abc123")).toBe(true);
    expect(isShortMapsLink("https://goo.gl/maps/abc")).toBe(true);
    expect(isShortMapsLink("https://goo.gl/other")).toBe(false);
    expect(isShortMapsLink("http://maps.app.goo.gl/abc")).toBe(false);
    expect(isShortMapsLink("https://evil.example/maps.app.goo.gl")).toBe(false);
  });

  it("accepts only Google Maps links", () => {
    expect(isGoogleMapsUrl("https://www.google.com/maps/place/x")).toBe(true);
    expect(isGoogleMapsUrl("https://www.google.lk/maps/@6.9,79.8,15z")).toBe(true);
    expect(isGoogleMapsUrl("https://maps.google.com/?q=1,2")).toBe(true);
    expect(isGoogleMapsUrl("https://maps.app.goo.gl/abc")).toBe(true);
    expect(isGoogleMapsUrl("https://www.google.com/search?q=x")).toBe(false);
    expect(isGoogleMapsUrl("https://google.com.evil.example/maps")).toBe(false);
    expect(isGoogleMapsUrl("javascript:alert(1)")).toBe(false);
  });

  it("builds directions links", () => {
    expect(directionsUrl({ lat: 6.9, lng: 79.8 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=6.9,79.8",
    );
    expect(directionsUrl({ query: "Cinnamon Grand, Colombo 03" })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=Cinnamon%20Grand%2C%20Colombo%2003",
    );
    expect(directionsUrl({ query: "  " })).toBeNull();
  });
});
