const descriptions = [
  "Curly updo and ivory blazer",
  "Wavy brown hair and beard",
  "Black bob and rust shirt",
  "Silver hair and round glasses",
  "Silver pixie cut and black turtleneck",
  "Shaved head and olive jacket",
  "Dark waves and gold hoops",
  "Black frames and charcoal sweater",
  "Slate headscarf",
  "Dark curls and mustache",
  "Auburn hair and freckles",
  "Gray beard and rectangular glasses",
];

export const portraits = descriptions.map((description, index) => {
  const number = String(index + 1).padStart(2, "0");
  return {
    label: `Portrait ${number} · ${description}`,
    path: `/avatars/portrait-${number}.webp`,
  };
});
