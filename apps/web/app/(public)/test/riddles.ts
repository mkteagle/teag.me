const riddles = [
  ["Why did the QR code go to therapy?", "It had trouble opening up."],
  ["Why did the bicycle take a nap?", "It was two-tired."],
  ["What do you call a bear with no teeth?", "A gummy bear."],
  ["Why did the phone put on glasses?", "It lost its contacts."],
  ["What gets wetter as it dries?", "A towel."],
  ["What do you call a fake noodle?", "An impasta."],
  ["Why did the cookie visit the doctor?", "It felt crummy."],
  ["What kind of tree fits in your hand?", "A palm tree."],
  ["Why did the computer get cold?", "It left its Windows open."],
  ["What has four wheels and flies?", "A garbage truck."],
  ["What do you call a sleeping dinosaur?", "A dino-snore."],
  ["Why did the tomato blush?", "It saw the salad dressing."],
  ["What can travel the world while staying in one corner?", "A postage stamp."],
  ["What do you call a dog that can do magic?", "A Labracadabrador."],
  ["What do you call cheese that belongs to someone else?", "Nacho cheese."],
  ["Why did the calendar look nervous?", "Its days were numbered."],
  ["What has a neck but no head?", "A bottle."],
  ["How does the moon cut its hair?", "Eclipse it."],
  ["Why did the picture go to jail?", "It was framed."],
  ["What has ears but never listens?", "A field of corn."],
  ["What do you call a fish wearing a bow tie?", "Sofishticated."],
  ["Why did the math book look sad?", "It had too many problems."],
  ["What has a thumb and four fingers but no bones?", "A glove."],
  ["How do you organize a party in space?", "You planet."],
  ["Why did the scarecrow win an award?", "It was outstanding in its field."],
  ["What has teeth but can’t bite?", "A comb."],
  ["What did one wall say to the other?", "Meet you at the corner."],
  ["Why did the QR code skip the dance?", "It felt a little square."],
] as const;

export function dailyRiddle(now = Date.now()) {
  const day = Math.floor(now / 86_400_000);
  return riddles[day % riddles.length]!;
}
