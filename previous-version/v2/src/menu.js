// [name, description, price in rupees]
export const MENU = {
  'Coffee': [
    ['Filter coffee', 'Strong decoction with hot, frothy milk', 40],
    ['Espresso', 'A short, intense shot', 90],
    ['Americano', 'Espresso topped up with hot water', 110],
    ['Cappuccino', 'Espresso, steamed milk and thick foam', 140],
    ['Latte', 'Espresso with plenty of steamed milk', 150],
    ['Mocha', 'Espresso, chocolate and milk', 170],
    ['Cold coffee', 'Blended and chilled, with ice cream', 160],
  ],
  'Snacks and bakes': [
    ['Butter bun', 'Toasted on the griddle', 50],
    ['Veg puff', 'Flaky pastry with spiced vegetables', 40],
    ['Grilled sandwich', 'Vegetables, cheese and green chutney', 120],
    ['Banana bread', 'Thick slice, served warm', 90],
    ['Chocolate brownie', 'Dense and fudgy', 110],
    ['Masala chai', "For the friend who doesn't drink coffee", 30],
    ['Hot chocolate', 'Rich cocoa and steamed milk', 150],
  ],
};

export const LAYERS = {
  coffee:   { label: 'Decoction', color: '#35180b' },
  choc:     { label: 'Chocolate', color: '#6b2c19' },
  water:    { label: 'Hot water', color: '#6e3214' },
  milk:     { label: 'Steamed milk', color: '#b98255' },
  foam:     { label: 'Foam', color: '#efd9b0' },
  icecream: { label: 'Ice cream', color: '#fff0c4' },
};

// parts are shares of a full glass, listed bottom to top
export const DRINKS = {
  'Filter coffee': { recipe: 'Decoction, hot milk and a head of froth.', parts: { coffee: 25, milk: 50, foam: 14 } },
  'Espresso':      { recipe: 'Just coffee. Small and strong.', parts: { coffee: 22 }, names: { coffee: 'Espresso shot' } },
  'Americano':     { recipe: 'Espresso and hot water.', parts: { coffee: 22, water: 60 }, names: { coffee: 'Espresso shot' } },
  'Cappuccino':    { recipe: 'Equal parts espresso, steamed milk and foam.', parts: { coffee: 29, milk: 29, foam: 29 }, names: { coffee: 'Espresso shot' } },
  'Latte':         { recipe: 'Espresso, lots of milk, a little foam.', parts: { coffee: 18, milk: 62, foam: 9 }, names: { coffee: 'Espresso shot' } },
  'Mocha':         { recipe: 'Espresso, chocolate, milk and foam.', parts: { coffee: 22, choc: 18, milk: 36, foam: 12 }, names: { coffee: 'Espresso shot' } },
  'Cold coffee':   { recipe: 'Chilled coffee and milk with a scoop of ice cream.', parts: { coffee: 18, milk: 56, icecream: 16 }, names: { coffee: 'Chilled coffee', milk: 'Cold milk' } },
};
