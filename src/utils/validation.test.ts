import { validatePhone, formatPhone, validateAmount, validateCount, validateEmail, validateName } from './validation.ts';
import { getPpitAbsenceStreaks, getPpitMobileError, getPpitRosterMembers } from './ppit.ts';
import { getGenderSummary } from './gender.ts';
import { getConsecutiveSundayAttendance, isSundayDate } from './visitorAttendance.ts';
import { isSameAttendanceSession } from './attendance.ts';
import { isFutureDate, normalizeDate } from './date.ts';
import { formatMemberId, nextMemberId } from './memberId.ts';

const assert = (cond: boolean, msg: string) => { if (!cond) throw new Error(msg); };

assert(isSameAttendanceSession(
  { serviceDate: '2026-03-15', serviceName: 'Sunday Service', serviceCategory: 'sunday' },
  { serviceDate: '2026-03-15', serviceName: 'Sunday Service', serviceCategory: 'sunday' }
), 'attendance session identity matches date, name, and category');
assert(!isSameAttendanceSession(
  { serviceDate: '2026-03-15', serviceName: 'Sunday Service', serviceCategory: 'sunday' },
  { serviceDate: '2026-03-15', serviceName: 'Wednesday Midweek', serviceCategory: 'midweek' }
), 'attendance session identity keeps different services separate');
assert(isSameAttendanceSession(
  { serviceDate: '2026-03-15', serviceName: 'Sunday Service' },
  { serviceDate: '2026-03-15', serviceName: 'Sunday Service', serviceCategory: 'sunday' }
), 'attendance session identity treats older records without a category as Sunday');

// Phone tests
assert(validatePhone('0245683836') === null, 'valid 10 digit');
assert(validatePhone('+233245683836') === null, 'valid +233');
assert(validatePhone('024568383') !== null, '9 digit invalid');
assert(validatePhone('02456838361') !== null, '11 digit invalid');
assert(validatePhone('02456abc36') !== null, 'letters invalid');
assert(validatePhone('') !== null, 'empty invalid');
assert(formatPhone('0245683836') === '+233245683836', 'format phone');

// Amount
assert(validateAmount('100') === null, 'valid amount');
assert(validateAmount('-5') !== null, 'negative invalid');
assert(validateAmount('10.123') !== null, '3 decimals invalid');
assert(validateAmount('0', false) !== null, 'zero invalid');

// Count
assert(validateCount('5') === null, 'valid count');
assert(validateCount('5.5') !== null, 'decimal count invalid');

// Email
assert(validateEmail('a@b.com') === null, 'valid email');
assert(validateEmail('bad') !== null, 'invalid email');

// Name
assert(validateName('John') === null, 'valid name');
assert(validateName('J') !== null, 'short name');
assert(validateName('John123') !== null, 'digits name');

const ppitStreaks = getPpitAbsenceStreaks([
  { ppit_member_id: 'one', session_date: '2026-03-01', status: 'Present' },
  { ppit_member_id: 'one', session_date: '2026-03-08', status: 'Absent' },
  { ppit_member_id: 'one', session_date: '2026-03-15', status: 'Absent' },
  { ppit_member_id: 'two', session_date: '2026-03-01', status: 'Absent' },
  { ppit_member_id: 'two', session_date: '2026-03-08', status: 'Absent' },
  { ppit_member_id: 'two', session_date: '2026-03-15', status: 'Absent' },
  { ppit_member_id: 'three', session_date: '2026-03-15', status: 'Present' }
]);
assert(ppitStreaks.get('one')?.count === 2, 'PPIT consecutive absences stop at the most recent presence');
assert(ppitStreaks.get('two')?.count === 3, 'PPIT consecutive absences reach critical threshold');
assert(ppitStreaks.get('three')?.count === 0, 'PPIT present member has no absence streak');

const ppitRoster = getPpitRosterMembers([
  { id: 'PPIT-001', name: 'Meeting leader' },
  { id: 'PPIT-002', name: 'Regular member' }
]);
assert(ppitRoster.length === 1 && ppitRoster[0].id === 'PPIT-002', 'PPIT meeting leader is excluded from the member roster');

const genderSummary = getGenderSummary([
  { gender: 'Male' },
  { gender: 'Female' },
  { gender: 'Female' },
  { gender: null },
  {}
]);
assert(genderSummary.total === 5 && genderSummary.unspecified === 2, 'gender summary counts unspecified values in the total');
assert(genderSummary.maleShare === '33.3%' && genderSummary.femaleShare === '66.7%', 'gender shares use only known gender values');
assert(genderSummary.maleToFemale === '1:2', 'gender ratio is simplified');
assert(getGenderSummary([{ gender: 'Female' }]).maleToFemale === '0:1', 'gender ratio supports zero males');
assert(getGenderSummary([]).maleToFemale === 'N/A', 'empty gender ratio is not divided by zero');

const visitorAttendance = [
  { id: '1', visitorId: 'v1', attendanceDate: '2026-03-01', status: 'Present' as const },
  { id: '2', visitorId: 'v1', attendanceDate: '2026-03-08', status: 'Present' as const },
  { id: '3', visitorId: 'v1', attendanceDate: '2026-03-15', status: 'Present' as const }
];
assert(isSundayDate('2026-03-15') && !isSundayDate('2026-03-16'), 'visitor attendance accepts Sundays only');
assert(getConsecutiveSundayAttendance(visitorAttendance, 'v1') === 3, 'three consecutive Sunday attendances reach promotion threshold');
assert(getConsecutiveSundayAttendance([
  ...visitorAttendance,
  { id: '4', visitorId: 'v1', attendanceDate: '2026-03-22', status: 'Absent' as const }
], 'v1') === 0, 'an absence resets the visitor attendance streak');
assert(getConsecutiveSundayAttendance([
  visitorAttendance[0],
  visitorAttendance[2]
], 'v1') === 1, 'a skipped Sunday breaks the visitor attendance streak');

const ppitContacts = [{ id: 'one', name: 'PPIT One', contact: '+233 24 123 4567' }];
assert(getPpitMobileError('024 123 4567', ppitContacts) !== null, 'PPIT detects duplicate phone numbers in alternate formats');
assert(getPpitMobileError('024123', ppitContacts) !== null, 'PPIT rejects a phone number that is too short');
assert(getPpitMobileError('0241234567', ppitContacts, 'one') === null, 'PPIT allows a member to retain their own mobile number');

// Date normalization & future date checks
assert(normalizeDate('23/03/2007') === '2007-03-23', 'normalizeDate converts DD/MM/YYYY to ISO');
assert(normalizeDate('2026-12-15') === '2026-12-15', 'normalizeDate preserves ISO YYYY-MM-DD');
assert(normalizeDate('') === null, 'normalizeDate returns null for empty input');
assert(isFutureDate('2099-01-01') === true, 'isFutureDate detects future dates');
assert(isFutureDate('2020-01-01') === false, 'isFutureDate allows past dates');

// Member ID formatting & sequencing
assert(formatMemberId('CPI-M-007') === 'CPI007', 'formatMemberId normalizes legacy CPI-M- format');
assert(nextMemberId(['CPI001', 'CPI002']) === 'CPI003', 'nextMemberId picks the next available ID');
assert(nextMemberId([]) === 'CPI001', 'nextMemberId starts at CPI001 for empty list');

// Custom service name session matching
assert(!isSameAttendanceSession(
  { serviceDate: '2026-12-15', serviceName: 'Sunday Service', serviceCategory: 'sunday' },
  { serviceDate: '2026-12-15', serviceName: 'Thanksgiving Service', serviceCategory: 'sunday' }
), 'custom service names are kept distinct on the same date');

console.log('All validation tests passed.');