/**
 * Günce — yazı tipleri. Hepsi Türkçe karakter (latin-ext) destekli.
 * Sunucuda barındırılır (next/font); tarayıcı Google'a istek atmaz.
 */
import { Bricolage_Grotesque, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";

export const fontSans = Geist({
  variable: "--font-geist",
  subsets: ["latin", "latin-ext"],
});

export const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const fontDisplay = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz", "wdth"],
});

export const fontSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
});

export const fontVariables = [
  fontSans.variable,
  fontMono.variable,
  fontDisplay.variable,
  fontSerif.variable,
].join(" ");
