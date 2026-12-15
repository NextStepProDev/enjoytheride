import * as migration_20261211_234716_initial from './20261211_234716_initial';
import * as migration_20261215_142333_trips_model from './20261215_142333_trips_model';

export const migrations = [
  {
    up: migration_20261211_234716_initial.up,
    down: migration_20261211_234716_initial.down,
    name: '20261211_234716_initial',
  },
  {
    up: migration_20261215_142333_trips_model.up,
    down: migration_20261215_142333_trips_model.down,
    name: '20261215_142333_trips_model'
  },
];
