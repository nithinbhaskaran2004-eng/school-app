/**
 * Seeds SchoolConnect with realistic demo data.
 * Run with `npm run seed` from the repo root. Safe to run repeatedly: it wipes
 * and rebuilds the demo dataset.
 */
import { db, newId } from './lib/db'
import { hashPassword } from './lib/auth'
import { addDaysFromToday, isWeekend, toISODate } from './lib/dates'

const DAY = 86_400_000
const isoDateTime = (daysFromNow: number): string => new Date(Date.now() + daysFromNow * DAY).toISOString()

type Value = string | number | null

function insert(table: string, values: Record<string, Value>): void {
  const keys = Object.keys(values)
  db.prepare(
    `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
  ).run(...keys.map((k) => values[k] as Value))
}

function reset(): void {
  db.pragma('foreign_keys = OFF')
  const tables = [
    'messages',
    'threads',
    'meetings',
    'help_requests',
    'notice_reads',
    'notices',
    'events',
    'faqs',
    'notes',
    'marks',
    'homework_submissions',
    'homework',
    'attendance',
    'parent_students',
    'parents',
    'teachers',
    'students',
    'subjects',
    'classes',
    'password_resets',
    'users',
  ]
  const wipe = db.transaction(() => {
    for (const table of tables) db.prepare(`DELETE FROM ${table}`).run()
  })
  wipe()
  db.pragma('foreign_keys = ON')
}

reset()

/* --------------------------------- accounts -------------------------------- */

const now = new Date().toISOString()
const adminPassword = hashPassword('Admin@123')
const teacherPassword = hashPassword('Teacher@123')
const parentPassword = hashPassword('Parent@123')
const studentPassword = hashPassword('Student@123')

function addUser(role: string, name: string, email: string, passwordHash: string, phone = ''): string {
  const id = newId()
  insert('users', {
    id,
    email,
    password_hash: passwordHash,
    role,
    full_name: name,
    phone,
    photo_url: null,
    created_at: now,
  })
  return id
}

const adminId = addUser('admin', 'Ananya Iyer', 'admin@schoolconnect.test', adminPassword, '+91 98200 11001')

const meeraId = addUser('teacher', 'Meera Rao', 'meera.rao@schoolconnect.test', teacherPassword, '+91 98200 22001')
const arjunId = addUser('teacher', 'Arjun Nair', 'arjun.nair@schoolconnect.test', teacherPassword, '+91 98200 22002')
const sarahId = addUser('teacher', 'Sarah Khan', 'sarah.khan@schoolconnect.test', teacherPassword, '+91 98200 22003')

const priyaId = addUser('parent', 'Priya Sharma', 'priya.sharma@schoolconnect.test', parentPassword, '+91 98450 33001')
const raviId = addUser('parent', 'Ravi Patel', 'ravi.patel@schoolconnect.test', parentPassword, '+91 98450 33002')

const aaravId = addUser('student', 'Aarav Sharma', 'aarav.sharma@schoolconnect.test', studentPassword)
const diyaId = addUser('student', 'Diya Sharma', 'diya.sharma@schoolconnect.test', studentPassword)
const ishaanId = addUser('student', 'Ishaan Patel', 'ishaan.patel@schoolconnect.test', studentPassword)

insert('teachers', { id: meeraId, employee_no: 'BWS-T-014' })
insert('teachers', { id: arjunId, employee_no: 'BWS-T-021' })
insert('teachers', { id: sarahId, employee_no: 'BWS-T-032' })

insert('parents', {
  id: priyaId,
  emergency_name: 'Vikram Sharma',
  emergency_phone: '+91 98450 33011',
  emergency_relation: 'Uncle',
})
insert('parents', {
  id: raviId,
  emergency_name: 'Nisha Patel',
  emergency_phone: '+91 98450 33012',
  emergency_relation: 'Aunt',
})

/* --------------------------------- classes --------------------------------- */

const class7Id = newId()
const class8Id = newId()
insert('classes', { id: class7Id, name: 'Class 7', section: 'A', class_teacher_id: meeraId })
insert('classes', { id: class8Id, name: 'Class 8', section: 'B', class_teacher_id: arjunId })

const subject = (name: string, code: string, classId: string, teacherId: string): string => {
  const id = newId()
  insert('subjects', { id, name, code, class_id: classId, teacher_id: teacherId })
  return id
}

const math7 = subject('Mathematics', 'MATH7', class7Id, meeraId)
const science7 = subject('Science', 'SCI7', class7Id, arjunId)
const english7 = subject('English', 'ENG7', class7Id, sarahId)
const math8 = subject('Mathematics', 'MATH8', class8Id, meeraId)
const science8 = subject('Science', 'SCI8', class8Id, arjunId)
const english8 = subject('English', 'ENG8', class8Id, sarahId)

/* -------------------------------- students --------------------------------- */

insert('students', {
  id: aaravId,
  class_id: class7Id,
  roll_no: '12',
  admission_no: 'BWS/2021/0142',
  date_of_birth: '2013-04-18',
  blood_group: 'O+',
  address: '24 Rosewood Lane, Pune 411001',
})
insert('students', {
  id: diyaId,
  class_id: class7Id,
  roll_no: '13',
  admission_no: 'BWS/2023/0217',
  date_of_birth: '2015-09-02',
  blood_group: 'O+',
  address: '24 Rosewood Lane, Pune 411001',
})
insert('students', {
  id: ishaanId,
  class_id: class8Id,
  roll_no: '04',
  admission_no: 'BWS/2020/0088',
  date_of_birth: '2012-12-11',
  blood_group: 'B+',
  address: '7 Hillview Road, Pune 411004',
})

insert('parent_students', { parent_id: priyaId, student_id: aaravId, relationship: 'Mother' })
insert('parent_students', { parent_id: priyaId, student_id: diyaId, relationship: 'Mother' })
insert('parent_students', { parent_id: raviId, student_id: ishaanId, relationship: 'Father' })

/* ------------------------------- attendance -------------------------------- */

const students = [aaravId, diyaId, ishaanId]
const attendance = db.prepare(
  `INSERT INTO attendance (id, student_id, date, status, note, marked_by)
   VALUES (?, ?, ?, ?, ?, ?)
   ON CONFLICT (student_id, date) DO UPDATE SET status = excluded.status, note = excluded.note`,
)

// A month and a half of weekdays with a deterministic mix of statuses.
for (let offset = 44; offset >= 0; offset -= 1) {
  const date = addDaysFromToday(-offset)
  if (isWeekend(date)) continue
  students.forEach((studentId, index) => {
    const roll = (index * 31 + offset * 17) % 100
    const status = roll < 84 ? 'present' : roll < 89 ? 'late' : roll < 95 ? 'absent' : 'leave'
    const note =
      status === 'leave' ? 'Family leave requested' : status === 'late' ? 'Arrived after assembly' : ''
    attendance.run(newId(), studentId, date, status, note, meeraId)
  })
}
// Guarantee a status for today so the dashboard always has something to show.
attendance.run(newId(), aaravId, toISODate(new Date()), 'present', '', meeraId)
attendance.run(newId(), ishaanId, toISODate(new Date()), 'late', 'Bus delay', arjunId)

/* -------------------------------- homework --------------------------------- */

const homeworkRows: Record<string, Value>[] = []
function addHomework(
  classId: string,
  subjectId: string,
  teacherId: string,
  title: string,
  description: string,
  dueInDays: number,
  createdDaysAgo: number,
): string {
  const id = newId()
  homeworkRows.push({
    id,
    class_id: classId,
    subject_id: subjectId,
    teacher_id: teacherId,
    title,
    description,
    due_date: addDaysFromToday(dueInDays),
    created_at: isoDateTime(-createdDaysAgo),
  })
  return id
}

const hwFractions = addHomework(
  class7Id,
  math7,
  meeraId,
  'Fractions worksheet 3',
  'Complete exercises 4.1 to 4.6 in the workbook. Show all working steps.',
  -4,
  9,
)
const hwCells = addHomework(
  class7Id,
  science7,
  arjunId,
  'Plant cell diagram',
  'Draw a labelled plant cell and write two functions for each organelle.',
  2,
  2,
)
const hwBookReview = addHomework(
  class7Id,
  english7,
  sarahId,
  'Book review: The Jungle Book',
  'Write a 300-word review covering the plot, your favourite character and one lesson from the story.',
  5,
  3,
)
const hwWordProblems = addHomework(
  class7Id,
  math7,
  meeraId,
  'Word problems set 2',
  'Solve the ten mixed-operation word problems on page 48.',
  -1,
  7,
)
const hwLabNotes = addHomework(
  class7Id,
  science7,
  arjunId,
  'Photosynthesis lab notes',
  'Write up the experiment we did in class: aim, apparatus, observations and conclusion.',
  8,
  1,
)
const hwSpelling = addHomework(
  class7Id,
  english7,
  sarahId,
  'Spelling list 7 practice',
  'Write each spelling word three times and use five of them in sentences.',
  -6,
  12,
)
const hwEquations = addHomework(
  class8Id,
  math8,
  meeraId,
  'Linear equations practice',
  'Solve questions 1-15 from the chapter 6 exercise.',
  1,
  4,
)
const hwPeriodic = addHomework(
  class8Id,
  science8,
  arjunId,
  'Periodic table quiz prep',
  'Memorise the first 20 elements with their symbols and atomic numbers.',
  4,
  2,
)
const hwEssay = addHomework(
  class8Id,
  english8,
  sarahId,
  'Essay: My favourite place',
  'A 350-word descriptive essay. Focus on sensory details.',
  -2,
  8,
)
const hwGeometry = addHomework(
  class8Id,
  math8,
  meeraId,
  'Geometry revision',
  'Revise theorems 6.1-6.4 and complete the revision sheet.',
  9,
  1,
)

for (const row of homeworkRows) insert('homework', row)

const submit = (homeworkId: string, studentId: string, daysAgo: number, note = ''): void => {
  insert('homework_submissions', {
    homework_id: homeworkId,
    student_id: studentId,
    submitted_at: isoDateTime(-daysAgo),
    note,
  })
}
submit(hwFractions, aaravId, 3)
submit(hwFractions, diyaId, 2)
submit(hwSpelling, aaravId, 5)
submit(hwSpelling, diyaId, 5)
submit(hwWordProblems, aaravId, 0)
submit(hwEssay, ishaanId, 2)

/* ---------------------------------- marks ---------------------------------- */

const markRows: Record<string, Value>[] = []
function addMark(
  studentId: string,
  subjectId: string,
  teacherId: string,
  title: string,
  type: 'test' | 'quiz',
  score: number,
  total: number,
  daysAgo: number,
): void {
  markRows.push({
    id: newId(),
    student_id: studentId,
    subject_id: subjectId,
    teacher_id: teacherId,
    title,
    type,
    score,
    total,
    date: addDaysFromToday(-daysAgo),
  })
}

addMark(aaravId, math7, meeraId, 'Fractions quiz', 'quiz', 18, 20, 40)
addMark(aaravId, math7, meeraId, 'Unit test 1', 'test', 42, 50, 26)
addMark(aaravId, math7, meeraId, 'Geometry quiz', 'quiz', 15, 20, 9)
addMark(aaravId, science7, arjunId, 'Cells quiz', 'quiz', 17, 20, 35)
addMark(aaravId, science7, arjunId, 'Unit test 1', 'test', 39, 50, 20)
addMark(aaravId, english7, sarahId, 'Grammar quiz', 'quiz', 16, 20, 30)
addMark(aaravId, english7, sarahId, 'Creative writing', 'test', 44, 50, 12)

addMark(diyaId, math7, meeraId, 'Fractions quiz', 'quiz', 16, 20, 40)
addMark(diyaId, math7, meeraId, 'Unit test 1', 'test', 38, 50, 26)
addMark(diyaId, math7, meeraId, 'Geometry quiz', 'quiz', 18, 20, 9)
addMark(diyaId, science7, arjunId, 'Cells quiz', 'quiz', 19, 20, 35)
addMark(diyaId, science7, arjunId, 'Unit test 1', 'test', 45, 50, 20)
addMark(diyaId, english7, sarahId, 'Grammar quiz', 'quiz', 14, 20, 30)
addMark(diyaId, english7, sarahId, 'Creative writing', 'test', 41, 50, 12)

addMark(ishaanId, math8, meeraId, 'Algebra quiz', 'quiz', 14, 20, 38)
addMark(ishaanId, math8, meeraId, 'Unit test 1', 'test', 36, 50, 24)
addMark(ishaanId, science8, arjunId, 'Atoms quiz', 'quiz', 16, 20, 33)
addMark(ishaanId, science8, arjunId, 'Unit test 1', 'test', 41, 50, 19)
addMark(ishaanId, english8, sarahId, 'Comprehension test', 'test', 35, 50, 15)
addMark(ishaanId, math8, meeraId, 'Equations quiz', 'quiz', 17, 20, 6)

for (const row of markRows) insert('marks', row)

/* ---------------------------------- notes ---------------------------------- */

const noteRows: { classId: string; subjectId: string; teacherId: string; title: string; body: string; daysAgo: number; url?: string }[] = [
  {
    classId: class7Id,
    subjectId: math7,
    teacherId: meeraId,
    title: 'Fractions: quick revision sheet',
    body: 'Remember: to add fractions the denominators must match. Convert mixed numbers to improper fractions first, then simplify at the end.',
    daysAgo: 6,
  },
  {
    classId: class7Id,
    subjectId: math7,
    teacherId: meeraId,
    title: 'Times tables practice plan',
    body: 'Ten minutes a day for two weeks. Focus on 7s, 8s and 9s, then mix them up.',
    daysAgo: 15,
  },
  {
    classId: class7Id,
    subjectId: science7,
    teacherId: arjunId,
    title: 'Plant cell parts and functions',
    body: 'Cell wall: support and shape. Cell membrane: controls what enters and leaves. Chloroplast: makes food using sunlight. Vacuole: stores water and nutrients.',
    daysAgo: 4,
  },
  {
    classId: class7Id,
    subjectId: english7,
    teacherId: sarahId,
    title: 'Writing a book review',
    body: 'Start with the title and author, summarise the story in three sentences, then share what you liked and one thing that could be better.',
    daysAgo: 8,
  },
  {
    classId: class8Id,
    subjectId: math8,
    teacherId: meeraId,
    title: 'Solving linear equations',
    body: 'Keep the equation balanced: whatever you do to one side, do to the other. Isolate the variable in two steps wherever possible.',
    daysAgo: 5,
  },
  {
    classId: class8Id,
    subjectId: science8,
    teacherId: arjunId,
    title: 'First 20 elements',
    body: 'Hydrogen, Helium, Lithium, Beryllium, Boron, Carbon, Nitrogen, Oxygen, Fluorine, Neon, Sodium, Magnesium, Aluminium, Silicon, Phosphorus, Sulfur, Chlorine, Argon, Potassium, Calcium.',
    daysAgo: 3,
    url: 'https://ptable.com',
  },
  {
    classId: class8Id,
    subjectId: english8,
    teacherId: sarahId,
    title: 'Descriptive writing checklist',
    body: 'Use at least three senses. Replace weak adjectives. Vary sentence length. Finish with a line that leaves an impression.',
    daysAgo: 11,
  },
]

for (const n of noteRows) {
  insert('notes', {
    id: newId(),
    class_id: n.classId,
    subject_id: n.subjectId,
    teacher_id: n.teacherId,
    title: n.title,
    body: n.body,
    resource_url: n.url ?? null,
    created_at: isoDateTime(-n.daysAgo),
  })
}

/* --------------------------------- notices --------------------------------- */

const notices = [
  {
    title: 'Water supply maintenance this Friday',
    body: 'The municipal water line will be serviced on Friday between 9:00 AM and 1:00 PM. Please send a filled water bottle with your child. The science labs will remain closed during this window.',
    category: 'urgent',
    daysAgo: 1,
  },
  {
    title: 'Parent-teacher meeting schedule released',
    body: 'Slots for the term 2 parent-teacher meetings are now open. Please book a time with your child’s class teacher through the SchoolConnect app. Meetings run from 2:00 PM to 5:30 PM next week.',
    category: 'general',
    daysAgo: 2,
  },
  {
    title: 'Annual Sports Day on 12 December',
    body: 'Students should report to the ground by 8:00 AM in their house colours. Parents are warmly invited; seating opens at 8:45 AM. A detailed event order will follow next week.',
    category: 'event',
    daysAgo: 4,
  },
  {
    title: 'Library timings extended',
    body: 'From this week the library stays open until 5:00 PM on weekdays. Borrowing limits remain at two books per student for a fortnight.',
    category: 'general',
    daysAgo: 7,
  },
  {
    title: 'Winter break begins 22 December',
    body: 'School will close for the winter break on 22 December and reopen on 5 January. Revision material for the mid-term exams will be shared on the app before the break.',
    category: 'event',
    daysAgo: 10,
  },
]

const noticeIds: string[] = []
for (const n of notices) {
  const id = newId()
  noticeIds.push(id)
  insert('notices', {
    id,
    title: n.title,
    body: n.body,
    category: n.category,
    author_id: adminId,
    published_at: isoDateTime(-n.daysAgo),
  })
}
// Priya has already opened the oldest notice.
insert('notice_reads', { notice_id: noticeIds[4], user_id: priyaId, read_at: isoDateTime(-9) })

/* --------------------------------- events ---------------------------------- */

const events: {
  title: string
  description: string
  type: 'event' | 'exam' | 'holiday'
  start: number
  end?: number
  classId?: string
}[] = [
  {
    title: 'Mid-term examinations',
    description: 'Written exams for all classes. Timetable will be shared by the class teacher.',
    type: 'exam',
    start: 6,
    end: 11,
  },
  {
    title: 'Annual Sports Day',
    description: 'Track and field events, house relays and the parents’ race.',
    type: 'event',
    start: 10,
  },
  { title: 'Mathematics unit test – Class 7', description: 'Chapters 4 and 5.', type: 'exam', start: 3, classId: class7Id },
  { title: 'Science exhibition', description: 'Class projects displayed in the main hall from 10:00 AM.', type: 'event', start: 14 },
  { title: 'Winter break begins', description: 'School reopens on 5 January.', type: 'holiday', start: 20, end: 34 },
  { title: 'Republic Day', description: 'School closed. Flag hoisting at 8:00 AM for those attending.', type: 'holiday', start: 55 },
]

for (const e of events) {
  insert('events', {
    id: newId(),
    title: e.title,
    description: e.description,
    type: e.type,
    start_date: addDaysFromToday(e.start),
    end_date: e.end === undefined ? null : addDaysFromToday(e.end),
    class_id: e.classId ?? null,
    created_by: adminId,
  })
}

/* ---------------------------------- FAQs ----------------------------------- */

const faqs = [
  ['How do I reset my password?', 'Use “Forgot password?” on the sign-in screen. The school office is notified and will help you set a new password within one working day.', 'Account'],
  ['How do I switch between my children?', 'Tap your child’s name in the top bar (or the child switcher on the dashboard) and choose the child you want to view.', 'Account'],
  ['How is attendance percentage calculated?', 'Present and late days count as attended. Leave days are recorded but do not count against your child.', 'Attendance'],
  ['Can I submit homework from the app?', 'Students can open any pending homework and tap “Mark as submitted”. Attachments are collected by the teacher in class.', 'Homework'],
  ['How do I book a parent-teacher meeting?', 'Open More → Meetings, choose a teacher, pick a date and time slot, and submit. You will see the status change to confirmed once the teacher accepts.', 'Meetings'],
  ['Where can I download my child’s ID card?', 'Open More → ID card. You can print it or save it as a PDF from the print dialog.', 'ID cards'],
  ['Who do I contact in an emergency?', 'Call the school office on +91 20 4000 1234. For pickup changes, the office must be informed in writing before 1:00 PM.', 'Safety'],
]

faqs.forEach(([question, answer, category], index) => {
  insert('faqs', { id: newId(), question, answer, category, sort_order: index })
})

/* --------------------------- meetings & chat ------------------------------- */

insert('meetings', {
  id: newId(),
  parent_id: priyaId,
  teacher_id: meeraId,
  student_id: aaravId,
  date: addDaysFromToday(4),
  time_slot: '3:30 PM',
  status: 'requested',
  note: 'Would like to discuss Aarav’s progress in geometry.',
  created_at: isoDateTime(-1),
})
insert('meetings', {
  id: newId(),
  parent_id: priyaId,
  teacher_id: arjunId,
  student_id: diyaId,
  date: addDaysFromToday(6),
  time_slot: '2:00 PM',
  status: 'confirmed',
  note: 'Science project feedback.',
  created_at: isoDateTime(-3),
})
insert('meetings', {
  id: newId(),
  parent_id: raviId,
  teacher_id: sarahId,
  student_id: ishaanId,
  date: addDaysFromToday(3),
  time_slot: '4:00 PM',
  status: 'requested',
  note: 'Essay writing support.',
  created_at: isoDateTime(-1),
})

const threadOne = newId()
insert('threads', {
  id: threadOne,
  parent_id: priyaId,
  teacher_id: meeraId,
  student_id: aaravId,
  last_message_at: isoDateTime(-1),
})
const threadTwo = newId()
insert('threads', {
  id: threadTwo,
  parent_id: priyaId,
  teacher_id: arjunId,
  student_id: diyaId,
  last_message_at: isoDateTime(-2),
})

const messages: [string, string, string, number][] = [
  [threadOne, priyaId, 'Hello Ms Rao, Aarav was a little confused by question 6 on the fractions worksheet. Could you clarify the method?', -3],
  [threadOne, meeraId, 'Hello Mrs Sharma! Question 6 needs the denominators to match first. Multiply the first fraction by 4/4 and the second by 3/3, then add.', -3],
  [threadOne, priyaId, 'That makes sense, thank you. He has finished the rest of the sheet.', -2],
  [threadOne, meeraId, 'Wonderful. I have marked it as received. Please remind him to bring the workbook on Monday.', -1],
  [threadTwo, priyaId, 'Good morning Mr Nair, Diya would like to redo the plant cell diagram. Is that alright?', -4],
  [threadTwo, arjunId, 'Of course. She can submit the improved diagram by Friday and I will update her grade.', -2],
]
for (const [threadId, senderId, body, daysAgo] of messages) {
  insert('messages', {
    id: newId(),
    thread_id: threadId,
    sender_id: senderId,
    body,
    created_at: isoDateTime(daysAgo),
    read_at: daysAgo <= -2 ? isoDateTime(daysAgo + 1) : null,
  })
}

insert('help_requests', {
  id: newId(),
  user_id: priyaId,
  subject: 'Bus route change request',
  message: 'We have moved to a new address on Hillview Road. Could the school update our pickup point from next week?',
  status: 'open',
  created_at: isoDateTime(-2),
})

const counts = {
  users: db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number },
  attendance: db.prepare('SELECT COUNT(*) AS n FROM attendance').get() as { n: number },
  homework: db.prepare('SELECT COUNT(*) AS n FROM homework').get() as { n: number },
  marks: db.prepare('SELECT COUNT(*) AS n FROM marks').get() as { n: number },
}

console.log('Seeded SchoolConnect demo data:')
console.log(`  users: ${counts.users.n}, attendance rows: ${counts.attendance.n}`)
console.log(`  homework: ${counts.homework.n}, marks: ${counts.marks.n}`)
console.log('')
console.log('Demo logins (email / password):')
console.log('  admin@schoolconnect.test / Admin@123')
console.log('  meera.rao@schoolconnect.test / Teacher@123  (also arjun.nair@, sarah.khan@)')
console.log('  priya.sharma@schoolconnect.test / Parent@123  (two children)')
console.log('  ravi.patel@schoolconnect.test / Parent@123  (one child)')
console.log('  aarav.sharma@schoolconnect.test / Student@123  (also diya.sharma@, ishaan.patel@)')
