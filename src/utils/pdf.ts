import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AttendanceRecord, FeeRecord, Student, TuitionClass } from '../types';
import { formatCurrency, formatMonthLabel } from './date';
import { formatPhoneDisplay } from './sms';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function shortDateHeader(dateISO: string, index: number): string {
  const parts = dateISO.split('-');
  if (parts.length !== 3) return `Day ${index + 1}`;
  return `D${index + 1}\n${parts[1]}/${parts[2]}`;
}

export function downloadAttendancePdf(params: {
  appName: string;
  teacherName: string;
  tuitionClass: TuitionClass;
  monthISO: string;
  sessionDates: string[];
  students: Student[];
  attendance: AttendanceRecord[];
}) {
  const { appName, teacherName, tuitionClass, monthISO, sessionDates, students, attendance } =
    params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const monthLabel = formatMonthLabel(monthISO);

  // Header bar
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(appName, 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${teacherName}  •  Monthly Attendance Report`, 14, 19);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(monthLabel, 196, 12, { align: 'right' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${new Date().toLocaleDateString('en-LK')}`, 196, 19, { align: 'right' });

  // Class summary
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(tuitionClass.name, 14, 38);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Grade: ${tuitionClass.grade || '-'}   |   Schedule: ${tuitionClass.schedule || '-'}   |   Students: ${students.length}`,
    14,
    44
  );

  const head = [
    [
      '#',
      'Student Name',
      'Mobile',
      ...sessionDates.map((d, i) => shortDateHeader(d, i)),
      'P',
      'A',
      'L',
    ],
  ];

  const body = students.map((stu, idx) => {
    let p = 0;
    let a = 0;
    let l = 0;
    const cells = sessionDates.map((date) => {
      const rec = attendance.find(
        (r) => r.classId === tuitionClass.id && r.studentId === stu.id && r.date === date
      );
      if (!rec) return '-';
      if (rec.status === 'present') {
        p += 1;
        return 'P';
      }
      if (rec.status === 'absent') {
        a += 1;
        return 'A';
      }
      l += 1;
      return 'L';
    });

    return [
      String(idx + 1),
      stu.name,
      formatPhoneDisplay(stu.mobile),
      ...cells,
      String(p),
      String(a),
      String(l),
    ];
  });

  autoTable(doc, {
    startY: 50,
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      halign: 'center',
      valign: 'middle',
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { halign: 'left', cellWidth: 46 },
      2: { halign: 'left', cellWidth: 28 },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index >= 3 && data.column.index < 3 + sessionDates.length) {
        const val = data.cell.raw;
        if (val === 'P') {
          data.cell.styles.textColor = [5, 150, 105];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'A') {
          data.cell.styles.textColor = [225, 29, 72];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'L') {
          data.cell.styles.textColor = [217, 119, 6];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 60;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Legend:  P = Present   |   A = Absent   |   L = Late   |   - = Not Marked', 14, finalY + 8);

  const fileName = `${slugify(tuitionClass.name)}-attendance-${monthISO}.pdf`;
  doc.save(fileName);
}

export function downloadFeesPdf(params: {
  appName: string;
  teacherName: string;
  currency: string;
  tuitionClass: TuitionClass;
  monthISO: string;
  students: Student[];
  fees: FeeRecord[];
}) {
  const { appName, teacherName, currency, tuitionClass, monthISO, students, fees } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const monthLabel = formatMonthLabel(monthISO);
  const expected = tuitionClass.monthlyFee || 0;

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(appName, 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${teacherName}  •  Class Fees Report`, 14, 19);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(monthLabel, 196, 12, { align: 'right' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${new Date().toLocaleDateString('en-LK')}`, 196, 19, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(tuitionClass.name, 14, 38);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Monthly Fee: ${formatCurrency(expected, currency)}   |   Students: ${students.length}`,
    14,
    44
  );

  let totalCollected = 0;
  let totalPending = 0;
  let paidCount = 0;

  const body = students.map((stu, idx) => {
    const rec = fees.find(
      (f) => f.classId === tuitionClass.id && f.studentId === stu.id && f.month === monthISO
    );
    const status = rec?.status || 'unpaid';
    const paid = rec?.amountPaid || 0;
    const balance = Math.max(0, expected - paid);

    totalCollected += paid;
    totalPending += balance;
    if (status === 'paid') paidCount += 1;

    return [
      String(idx + 1),
      stu.name,
      formatPhoneDisplay(stu.mobile),
      status.toUpperCase(),
      formatCurrency(paid, currency),
      formatCurrency(balance, currency),
      rec?.paidDate || '-',
    ];
  });

  autoTable(doc, {
    startY: 50,
    head: [['#', 'Student Name', 'Mobile', 'Status', 'Paid', 'Balance', 'Date']],
    body,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      halign: 'center',
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { halign: 'left', cellWidth: 48 },
      2: { halign: 'left', cellWidth: 28 },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 3) {
        const val = data.cell.raw;
        if (val === 'PAID') {
          data.cell.styles.textColor = [5, 150, 105];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'PARTIAL') {
          data.cell.styles.textColor = [217, 119, 6];
          data.cell.styles.fontStyle = 'bold';
        } else {
          data.cell.styles.textColor = [225, 29, 72];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 60;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Paid: ${paidCount}/${students.length}   |   Total Collected: ${formatCurrency(totalCollected, currency)}   |   Total Pending: ${formatCurrency(totalPending, currency)}`,
    14,
    finalY + 9
  );

  const fileName = `${slugify(tuitionClass.name)}-fees-${monthISO}.pdf`;
  doc.save(fileName);
}
