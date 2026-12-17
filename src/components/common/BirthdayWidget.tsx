import React, { useState } from 'react';
import { Cake, Phone, MessageSquare, Sparkles, Calendar, ChevronRight } from 'lucide-react';
import { Member } from '../../types/cms';
import { getCleanDialPhone } from '../../utils/phone';

interface BirthdayWidgetProps {
  members: Member[];
  title?: string;
  subtitle?: string;
}

interface BirthdayPerson {
  member: Member;
  dob: string;
  birthDateThisYear: Date;
  daysUntil: number;
  isToday: boolean;
  age?: number;
  formattedDate: string;
}

export const BirthdayWidget: React.FC<BirthdayWidgetProps> = ({
  members,
  title = 'Birthdays & Celebrations',
  subtitle = 'Upcoming celebrations across your flock'
}) => {
  const [activeTab, setActiveTab] = useState<'week' | 'month' | 'all'>('week');

  const parseMemberBirthday = (m: Member): { dob: string } | null => {
    if (m.dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(m.dateOfBirth)) {
      return { dob: m.dateOfBirth };
    }
    if (m.generalNotes) {
      const match = m.generalNotes.match(/Date of Birth:\s*(\d{4}-\d{2}-\d{2})/i);
      if (match && match[1]) {
        return { dob: match[1] };
      }
    }
    return null;
  };

  const now = new Date();
  const currentYear = now.getFullYear();

  const birthdayList: BirthdayPerson[] = [];

  members.forEach((m) => {
    const parsed = parseMemberBirthday(m);
    if (!parsed) return;

    const [yearStr, monthStr, dayStr] = parsed.dob.split('-');
    const birthYear = parseInt(yearStr, 10);
    const birthMonth = parseInt(monthStr, 10) - 1;
    const birthDay = parseInt(dayStr, 10);

    let bdayThisYear = new Date(currentYear, birthMonth, birthDay);
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    let daysDiff = Math.round((bdayThisYear.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
    if (daysDiff < 0) {
      bdayThisYear = new Date(currentYear + 1, birthMonth, birthDay);
      daysDiff = Math.round((bdayThisYear.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
    }

    const isToday = daysDiff === 0;
    const age = birthYear ? currentYear - birthYear : undefined;

    const formattedDate = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric'
    }).format(new Date(currentYear, birthMonth, birthDay));

    birthdayList.push({
      member: m,
      dob: parsed.dob,
      birthDateThisYear: bdayThisYear,
      daysUntil: daysDiff,
      isToday,
      age,
      formattedDate
    });
  });

  birthdayList.sort((a, b) => a.daysUntil - b.daysUntil);

  const filteredList = birthdayList.filter((item) => {
    if (activeTab === 'week') return item.daysUntil <= 7;
    if (activeTab === 'month') return item.daysUntil <= 30;
    return true;
  });

  const todayCount = birthdayList.filter((b) => b.isToday).length;

  return (
    <div data-tour="birthday-roster" className="p-6 bg-[#0F172A] shadow-xl space-y-4">
      {/* Widget Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#0F172A] flex items-center justify-center text-[#2563EB]">
            <Cake className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#FFFFFF] tracking-wide">{title}</h3>
              {todayCount > 0 && (
                <span className="px-2 py-0.5 bg-[#FFFFFF] text-[#FFFFFF] text-[10px] font-extrabold animate-pulse flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  {todayCount} Today!
                </span>
              )}
            </div>
            <p className="text-xs text-[#FFFFFF]/78">{subtitle}</p>
          </div>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center bg-[#0F172A] p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('week')}
            className={`px-3 py-1.5  transition-colors font-bold cursor-pointer ${
              activeTab === 'week' ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm' : 'text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
            }`}
          >
            Next 7 Days
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('month')}
            className={`px-3 py-1.5  transition-colors font-bold cursor-pointer ${
              activeTab === 'month' ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm' : 'text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
            }`}
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5  transition-colors font-bold cursor-pointer ${
              activeTab === 'all' ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm' : 'text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
            }`}
          >
            All ({birthdayList.length})
          </button>
        </div>
      </div>

      {/* Birthday Roster Table */}
      {filteredList.length === 0 ? (
        <div className="py-8 text-center text-[#FFFFFF]/78 text-xs">
          <Cake className="w-8 h-8 mx-auto mb-2 text-[#FFFFFF]/78 opacity-50" />
          No data recorded yet
        </div>
      ) : (
        <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-white/15 bg-[#0F172A]">
          <table className="w-full min-w-[520px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/15 bg-[#111D35] text-[10px] uppercase tracking-wider text-[#FFFFFF]/80 font-bold sticky top-0">
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Shepherd Group</th>
                <th className="py-2.5 px-3">Birthday</th>
                <th className="py-2.5 px-3">Countdown</th>
                <th className="py-2.5 px-3 text-right">Reach Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredList.map(({ member, daysUntil, isToday, age, formattedDate }) => (
                <tr key={member.id} className="hover:bg-[#111D35]/60 transition-colors">
                  <td className="py-2.5 px-3">
                    <p className="font-bold text-[#FFFFFF] uppercase">
                      {member.firstName} {member.lastName}
                    </p>
                    <p className="text-[10px] text-[#FFFFFF]/70 font-mono">{member.phone}</p>
                  </td>
                  <td className="py-2.5 px-3 text-[#FFFFFF]/85">
                    <p>{member.cellGroup}</p>
                    {member.currentShepherdName && (
                      <p className="text-[10px] text-[#FFFFFF]/65">{member.currentShepherdName}</p>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#FFFFFF]">
                    {formattedDate}{age ? ` (${age} yrs)` : ''}
                  </td>
                  <td className="py-2.5 px-3">
                    {isToday ? (
                      <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                        Today
                      </span>
                    ) : daysUntil === 1 ? (
                      <span className="inline-flex items-center rounded-full border border-[#2563EB]/50 bg-[#2563EB]/20 px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
                        Tomorrow
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#FFFFFF]/80">In {daysUntil} days</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <a
                        href={`tel:${getCleanDialPhone(member.phone)}`}
                        className="rounded-md border border-white/15 p-1.5 bg-[#17212D] hover:bg-[#2563EB] text-[#FFFFFF] transition-colors cursor-pointer"
                        title={`Call ${member.firstName}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={`sms:${getCleanDialPhone(member.phone)}?body=Happy Birthday ${member.firstName}! May God bless you abundantly from Cross Passion International!`}
                        className="rounded-md border border-white/15 p-1.5 bg-[#17212D] hover:bg-[#2563EB] text-[#FFFFFF] transition-colors cursor-pointer"
                        title={`Send Birthday SMS to ${member.firstName}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default BirthdayWidget;
