import type { Migration } from './types';

/**
 * 키 측정 — fields the sidecar has sent since v6/v7 that the app used to drop.
 *
 * Local only: none of these go to /shots/v2 (the server's spec has no field for
 * them). They are here so a wrong height can be diagnosed from the kiosk's own
 * database: `method` says which estimator ran, `floor_at_feet_cm` says whether
 * the floor under the visitor still matches calibration, `arms_touching` says
 * which sizes were landmark guesses, and the girths are kept for later analysis.
 * Rows written before this migration hold NULL in every one of them.
 */
export const migration012: Migration = {
  version: 12,
  name: 'height_diagnostics',
  up: (db) => {
    db.exec(`
      ALTER TABLE height_measurements ADD COLUMN chest_girth_cm REAL;
      ALTER TABLE height_measurements ADD COLUMN waist_girth_cm REAL;
      ALTER TABLE height_measurements ADD COLUMN hip_girth_cm REAL;
      ALTER TABLE height_measurements ADD COLUMN method TEXT;
      ALTER TABLE height_measurements ADD COLUMN floor_at_feet_cm REAL;
      ALTER TABLE height_measurements ADD COLUMN arms_touching TEXT;
    `);
  },
};
