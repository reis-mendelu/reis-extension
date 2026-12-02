/**
 * The off-switch for Podpořit reIS's Novinky rows: the launch row, the appeal
 * and the expiry notice (utils/supportAppeal.ts). #594's lesson: an appeal
 * written into the app needs a way to stop it.
 *
 * Off means inert: the device evaluates nothing, writes nothing and Novinky
 * shows no support row (guard: supportAppealSwitch.test.ts). The Profil chip
 * stays. Turning it off reaches phones with the next release.
 *
 * The switch that needs no release is the store's: take the products off sale
 * in App Store Connect and Play Console, and the rows, the chip and the sheet
 * all go (no products, nothing shows).
 */
export const SUPPORT_APPEAL_ON = true;
