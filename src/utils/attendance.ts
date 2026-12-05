export const isSameAttendanceSession = (
  record: { serviceDate: string; serviceName: string; serviceCategory?: string },
  session: { serviceDate: string; serviceName: string; serviceCategory: string }
): boolean =>
  record.serviceDate === session.serviceDate &&
  record.serviceName === session.serviceName &&
  (record.serviceCategory || 'sunday') === session.serviceCategory;
