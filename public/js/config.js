'use strict';

const CONFIG = {
  event: {
    name: 'Project Annual Picnic',
    year: '2027',
    date: 'Date to be announced',
    venue: 'Green Meadows Lawns, Pune',
    departure: 'Departure time to be confirmed'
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
      'Central Station'
    ]
  },

  food: ['Veg', 'Non-Veg'],

  gender: ['Male', 'Female', 'Other'],

  extra1: {
    label: 'Shift',
    options: ['Morning', 'General', 'Evening', 'Night']
  },

  extra2: {
    label: 'Travel days',
    options: ['Mon – Fri', 'Mon – Sat']
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
