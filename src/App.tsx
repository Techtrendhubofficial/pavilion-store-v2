import React, { useState, useEffect } from 'react';

interface Variant {
  id?: string;
  label: string;
  price?: string;
  image?: string;
}

interface Product {
  id: string;
  category: string;
  name: string;
  price: string;
  oldPrice: string;
  image: string;
  video?: string;
  variants?: Variant[];
  desc: string;
}

const FREE_SHIPPING_THRESHOLD = 50.0;
const FLAT_SHIPPING_RATE = 6.9;

const PRODUCTS: Product[] = [
  {
    id: "PV-US-06",
    category: "Electronics",
    name: "360° Rotating Magnetic Fast Charging Cable (Type-C, 3FT Black)",
    price: "16.90",
    oldPrice: "24.90",
    image: "https://cf.cjdropshipping.com/15452352/4425658622770.jpg",
    video: "",
    desc: "360-degree rotating magnetic connector Type-C fast charging cable for effortless one-hand connection and dust protection."
  },
  {
    id: "PV-US-07",
    category: "Electronics",
    name: "240W 2-in-1 Fast Charging Foldable Phone Stand Data Cable (Type-C to Type-C)",
    price: "22.90",
    oldPrice: "32.00",
    image: "https://cf.cjdropshipping.com/quick/product/17cb4deb-f608-4add-9276-61729d994e7b.jpg",
    video: "/videos/charging-cable-stand.mp4",
    desc: "240W high-speed Type-C to Type-C charging cable with built-in foldable desktop phone stand."
  },
  {
    id: "PV-US-08",
    category: "Electronics",
    name: "Gravity Bracket Car Wireless Charger & Auto-Clamping Phone Mount",
    price: "39.90",
    oldPrice: "55.00",
    image: "https://cf.cjdropshipping.com/15247008/804007468341.jpg",
    video: "",
    desc: "Smart gravity auto-clamping car air-vent phone holder with fast wireless charging support."
  },
  {
    id: "PV-US-09",
    category: "Fashion",
    name: "Funny Puppy Soldier Standing Costume Suit for Small & Medium Dogs",
    price: "32.90",
    oldPrice: "45.00",
    image: "https://oss-cf.cjdropshipping.com/product/2026/10/04/06/7c9decbb-21fb-4f92-ba39-03c2d9b09394_water.jpeg",
    video: "",
    variants: [
      { label: "Size S", price: "32.90" },
      { label: "Size M", price: "33.90" },
      { label: "Size L", price: "34.90" },
      { label: "Size XL", price: "35.90" }
    ],
    desc: "Hilarious standing soldier uniform costume for dogs and cats, soft breathable fabric for parties and photos."
  },
  {
    id: "PV-US-10",
    category: "Fashion",
    name: "Large Capacity Foldable Convertible Suit Garment Travel Duffle Bag",
    price: "69.90",
    oldPrice: "95.00",
    image: "https://cf.cjdropshipping.com/4dd4c97d-2a6a-4842-b0f8-489e87cfdc5b.jpg",
    video: "/videos/garment-travel-bag.mp4",
    desc: "2-in-1 convertible hanging garment bag and carry-on travel duffle with dedicated shoe compartment."
  },
  {
    id: "PV-US-11",
    category: "Beauty & Care",
    name: "EMS Thermal Neck Lifting & Firming Microcurrent Facial Massager",
    price: "44.90",
    oldPrice: "64.00",
    image: "https://oss-cf.cjdropshipping.com/product/2026/04/10/09/7026c535-dccb-4ca5-85d6-03731e36a688.jpg",
    video: "/videos/neck-massager.mp4",
    desc: "3-mode sonic vibration, thermal warmth, and EMS microcurrent device for neck and jawline skin tightening."
  },
  {
    id: "PV-US-12",
    category: "Home & Auto",
    name: "Cordless Handheld High-Power Car & Home Mini Vacuum Cleaner",
    price: "34.90",
    oldPrice: "49.00",
    image: "https://cf.cjdropshipping.com/1623900076083.jpg",
    video: "/videos/car-vacuum.mp4",
    desc: "Lightweight cordless portable vacuum cleaner with strong suction for car interiors, sofas, and keyboards."
  },
  {
    id: "PV-US-13-BLUE",
    category: "Electronics",
    name: "Crystal Cylinder Lipstick 32GB USB Flash Drive (Sapphire Blue)",
    price: "21.90",
    oldPrice: "29.90",
    image: "https://cf.cjdropshipping.com/2048/42836846567.jpg",
    video: "",
    variants: [
      { id: "PV-US-13-BLUE", label: "Sapphire Blue", price: "21.90", image: "https://cf.cjdropshipping.com/2048/42836846567.jpg" },
      { id: "PV-US-13-PINK", label: "Rose Pink", price: "21.
