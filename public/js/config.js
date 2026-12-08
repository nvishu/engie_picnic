/* ============================================================
   EDIT EVENT DETAILS AND DROPDOWN OPTIONS HERE
   ============================================================ */

const CONFIG = {
  event: {
    name: 'Project Annual Picnic',
    date: 'Date to be announced',
    venue: 'Green Meadows Lawns, Pune'
  },

  routes: ['North', 'South'],

  pickupsByRoute: {
    North: [
      'Tech Park — Gate 1',
      'Tech Park — Gate 3',
      'City Mall Circle',
      'Riverside Junction',
      'Airport Road Metro'
    ],

    South: [
      'Greenfield Society',
      'Lakeview Chowk',
      'Central Station',
      'South Stop 4 — update location',
      'South Stop 5 — update location'
    ]
  },

  food: ['Veg', 'Non-Veg'],

  gender: ['Male', 'Female', 'Other'],

  extra1: {
    label: 'Shift',
    options: [
      'Morning',
      'General',
      'Evening',
      'Night'
    ]
  },

  extra2: {
    label: 'Travel Days',
    options: [
      'Mon – Fri',
      'Mon – Sat'
    ]
  }
};

/*
 * Browser: CONFIG is available to app.js.
 * Server: the same config is used for validation.
 */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
