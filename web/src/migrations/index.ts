import * as migration_20261211_234716_initial from './20261211_234716_initial';
import * as migration_20261215_142333_trips_model from './20261215_142333_trips_model';
import * as migration_20261217_152920_company_details from './20261217_152920_company_details';
import * as migration_20261217_170535_editable_pages from './20261217_170535_editable_pages';
import * as migration_20261217_183816_trip_design_fields from './20261217_183816_trip_design_fields';
import * as migration_20261217_235735_page_drafts from './20261217_235735_page_drafts';
import * as migration_20261218_012153_home_page from './20261218_012153_home_page';
import * as migration_20261218_014532_about_second_photo from './20261218_014532_about_second_photo';
import * as migration_20261218_023054_bookings from './20261218_023054_bookings';
import * as migration_20261218_103932_bookings_anonymized_at from './20261218_103932_bookings_anonymized_at';
import * as migration_20261218_105018_broadcasts from './20261218_105018_broadcasts';
import * as migration_20261218_110645_contract_pdf from './20261218_110645_contract_pdf';
import * as migration_20261218_121008_booking_source from './20261218_121008_booking_source';
import * as migration_20261218_181607_newsletter from './20261218_181607_newsletter';
import * as migration_20261219_010615_contact_messages from './20261219_010615_contact_messages';
import * as migration_20261219_183756_standard_information_form from './20261219_183756_standard_information_form';
import * as migration_20261220_002556_privacy_policy from './20261220_002556_privacy_policy';
import * as migration_20261220_133854_why_us_cta_photo from './20261220_133854_why_us_cta_photo';
import * as migration_20261221_173439_booking_form_v2 from './20261221_173439_booking_form_v2';
import * as migration_20261221_184259_about_people from './20261221_184259_about_people';
import * as migration_20261224_154243_trip_extras from './20261224_154243_trip_extras';
import * as migration_20261225_163601_deposit_percent from './20261225_163601_deposit_percent';
import * as migration_20261227_122644_drop_trip_deposit from './20261227_122644_drop_trip_deposit';
import * as migration_20261228_214500_page_headings from './20261228_214500_page_headings';
import * as migration_20261229_132716_trip_difficulty from './20261229_132716_trip_difficulty';
import * as migration_20261230_113347_partner_list from './20261230_113347_partner_list';

export const migrations = [
  {
    up: migration_20261211_234716_initial.up,
    down: migration_20261211_234716_initial.down,
    name: '20261211_234716_initial',
  },
  {
    up: migration_20261215_142333_trips_model.up,
    down: migration_20261215_142333_trips_model.down,
    name: '20261215_142333_trips_model',
  },
  {
    up: migration_20261217_152920_company_details.up,
    down: migration_20261217_152920_company_details.down,
    name: '20261217_152920_company_details',
  },
  {
    up: migration_20261217_170535_editable_pages.up,
    down: migration_20261217_170535_editable_pages.down,
    name: '20261217_170535_editable_pages',
  },
  {
    up: migration_20261217_183816_trip_design_fields.up,
    down: migration_20261217_183816_trip_design_fields.down,
    name: '20261217_183816_trip_design_fields',
  },
  {
    up: migration_20261217_235735_page_drafts.up,
    down: migration_20261217_235735_page_drafts.down,
    name: '20261217_235735_page_drafts',
  },
  {
    up: migration_20261218_012153_home_page.up,
    down: migration_20261218_012153_home_page.down,
    name: '20261218_012153_home_page',
  },
  {
    up: migration_20261218_014532_about_second_photo.up,
    down: migration_20261218_014532_about_second_photo.down,
    name: '20261218_014532_about_second_photo',
  },
  {
    up: migration_20261218_023054_bookings.up,
    down: migration_20261218_023054_bookings.down,
    name: '20261218_023054_bookings',
  },
  {
    up: migration_20261218_103932_bookings_anonymized_at.up,
    down: migration_20261218_103932_bookings_anonymized_at.down,
    name: '20261218_103932_bookings_anonymized_at',
  },
  {
    up: migration_20261218_105018_broadcasts.up,
    down: migration_20261218_105018_broadcasts.down,
    name: '20261218_105018_broadcasts',
  },
  {
    up: migration_20261218_110645_contract_pdf.up,
    down: migration_20261218_110645_contract_pdf.down,
    name: '20261218_110645_contract_pdf',
  },
  {
    up: migration_20261218_121008_booking_source.up,
    down: migration_20261218_121008_booking_source.down,
    name: '20261218_121008_booking_source',
  },
  {
    up: migration_20261218_181607_newsletter.up,
    down: migration_20261218_181607_newsletter.down,
    name: '20261218_181607_newsletter',
  },
  {
    up: migration_20261219_010615_contact_messages.up,
    down: migration_20261219_010615_contact_messages.down,
    name: '20261219_010615_contact_messages',
  },
  {
    up: migration_20261219_183756_standard_information_form.up,
    down: migration_20261219_183756_standard_information_form.down,
    name: '20261219_183756_standard_information_form',
  },
  {
    up: migration_20261220_002556_privacy_policy.up,
    down: migration_20261220_002556_privacy_policy.down,
    name: '20261220_002556_privacy_policy',
  },
  {
    up: migration_20261220_133854_why_us_cta_photo.up,
    down: migration_20261220_133854_why_us_cta_photo.down,
    name: '20261220_133854_why_us_cta_photo',
  },
  {
    up: migration_20261221_173439_booking_form_v2.up,
    down: migration_20261221_173439_booking_form_v2.down,
    name: '20261221_173439_booking_form_v2',
  },
  {
    up: migration_20261221_184259_about_people.up,
    down: migration_20261221_184259_about_people.down,
    name: '20261221_184259_about_people',
  },
  {
    up: migration_20261224_154243_trip_extras.up,
    down: migration_20261224_154243_trip_extras.down,
    name: '20261224_154243_trip_extras',
  },
  {
    up: migration_20261225_163601_deposit_percent.up,
    down: migration_20261225_163601_deposit_percent.down,
    name: '20261225_163601_deposit_percent',
  },
  {
    up: migration_20261227_122644_drop_trip_deposit.up,
    down: migration_20261227_122644_drop_trip_deposit.down,
    name: '20261227_122644_drop_trip_deposit',
  },
  {
    up: migration_20261228_214500_page_headings.up,
    down: migration_20261228_214500_page_headings.down,
    name: '20261228_214500_page_headings',
  },
  {
    up: migration_20261229_132716_trip_difficulty.up,
    down: migration_20261229_132716_trip_difficulty.down,
    name: '20261229_132716_trip_difficulty',
  },
  {
    up: migration_20261230_113347_partner_list.up,
    down: migration_20261230_113347_partner_list.down,
    name: '20261230_113347_partner_list'
  },
];
