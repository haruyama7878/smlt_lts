import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });

const databaseUrl = process.env.SUPABASE_DATABASE_URL
  ?.replace(/[?&]sslrootcert=[^&]*=?/, "")
  .replace(/[?&]sslmode=[^&]*=?/, "")
  .replace("?&", "?")
  .replace(/\?$/, "");

const client = new pg.Client({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
});

await client.connect();

const teacherResult = await client.query(
  "select id, school_code from users where email = $1",
  ["giaovien.thao.2026@smartlotus.local"],
);
if (!teacherResult.rows[0]) throw new Error("Teacher not found");

const teacherId = teacherResult.rows[0].id;
const schoolCode = teacherResult.rows[0].school_code || "SCH-900";

const regularClasses = await client.query(
  "select id, label, name, color from classrooms where teacher_id = $1 and is_extra = false order by id",
  [teacherId],
);

const extraSpecs = [
  ["CLB Toán tư duy 6", "CLB-TOAN6", "teal", "Thứ 3 & Thứ 6 · 15:30–17:00"],
  ["Luyện thi Toán nâng cao", "THI-TOAN6", "purple", "Thứ 7 · 8:00–10:00"],
];

const extraIds = [];
for (let i = 0; i < extraSpecs.length; i++) {
  const [name, label, color, schedule] = extraSpecs[i];
  const result = await client.query(
    `insert into classrooms
      (teacher_id, name, label, subject, description, color, join_code, school_code, class_code,
       is_extra, schedule, start_date, end_date, created_at)
     values ($1, $2, $3, 'Toán', $4, $5, $6, $7, $8, true, $9, '2026-09-01', '2026-12-31',
             now() - ($10 * interval '1 day'))
     on conflict (teacher_id, label) do update set
       name = excluded.name,
       description = excluded.description,
       color = excluded.color,
       school_code = excluded.school_code,
       class_code = excluded.class_code,
       is_extra = true,
       schedule = excluded.schedule,
       start_date = excluded.start_date,
       end_date = excluded.end_date
     returning id`,
    [
      teacherId,
      name,
      label,
      i === 0 ? "Mở rộng tư duy và giải toán bằng nhiều cách." : "Nâng cao kỹ năng giải đề và tư duy logic.",
      color,
      `EXTRA${i + 1}2026`,
      schoolCode,
      `${schoolCode}-${label}`,
      schedule,
      40 - i * 12,
    ],
  );
  extraIds.push(result.rows[0].id);
}

const students = await client.query(
  "select id, display_name from users where email like 'hs6%@smartlotus.local' order by id",
);

for (const student of students.rows) {
  await client.query(
    `insert into classroom_invitations
      (classroom_id, student_id, status, created_at, responded_at)
     values ($1, $2, $3, now() - ($4 * interval '1 day'), $5)
     on conflict (classroom_id, student_id) do update set
       status = excluded.status,
       responded_at = excluded.responded_at`,
    [
      extraIds[student.id % 2],
      student.id,
      student.id % 5 === 0 ? "pending" : student.id % 3 === 0 ? "declined" : "accepted",
      2 + (student.id % 12),
      student.id % 5 === 0 ? null : new Date(),
    ],
  );
  if (student.id % 3 !== 0) {
    await client.query(
      `insert into classroom_memberships (classroom_id, student_id, joined_at)
       values ($1, $2, now() - ($3 * interval '1 day'))
       on conflict (classroom_id, student_id) do nothing`,
      [extraIds[student.id % 2], student.id, 5 + (student.id % 15)],
    );
  }
}

for (const extraId of extraIds) {
  await client.query(
    `insert into classroom_posts
      (classroom_id, author_id, title, content, category, is_pinned, likes_count, created_at)
     values ($1, $2, $3, $4, 'announcement', $5, $6, now() - ($7 * interval '1 day'))
     on conflict do nothing`,
    [
      extraId,
      teacherId,
      extraId === extraIds[0] ? "Lịch học và nội dung tuần này" : "Thông báo thử thách cuối tuần",
      extraId === extraIds[0]
        ? "Tuần này chúng ta luyện quy tắc dấu ngoặc, phân tích đề và giải bằng hai cách."
        : "Các em hoàn thành bộ 12 câu nâng cao trước Chủ nhật. Hãy ghi lại cách giải và câu cản trở.",
      true,
      12 + extraId,
      1,
    ],
  );

  await client.query(
    `insert into classroom_posts
      (classroom_id, author_id, title, content, category, is_pinned, likes_count, created_at)
     values ($1, $2, 'Mở rộng bài tập', 'Học sinh đọc tài liệu đính kèm, làm ví dụ mẫu và nộp lời giải ngắn.', 'lesson', false, $3, now() - 5 * interval '1 hour')
     on conflict do nothing`,
    [extraId, teacherId, 6 + extraId],
  );

  await client.query(
    `insert into classroom_materials
      (classroom_id, teacher_id, title, description, category, file_name, file_size, is_exclusive, download_count, created_at)
     values ($1, $2, $3, $4, 'document', $5, '1.2 MB', true, $6, now() - ($7 * interval '1 day'))
     on conflict do nothing`,
    [
      extraId,
      teacherId,
      extraId === extraIds[0] ? "Tổng hợp công thức Toán 6" : "Bộ đề luyện thi Toán nâng cao",
      extraId === extraIds[0]
        ? "Tóm tắt lý thuyết, ví dụ mẫu và bài luyện tập."
        : "12 đề có mức độ khó tăng dần kèm hướng dẫn suy luận.",
      extraId === extraIds[0] ? "Toan-6-Tong-hop.pdf" : "Luyen-thi-Toan-nang-cao.pdf",
      18 + extraId,
      3,
    ],
  );
}

for (const classroom of regularClasses.rows) {
  const members = await client.query(
    "select student_id from classroom_memberships where classroom_id = $1",
    [classroom.id],
  );
  for (const member of members.rows) {
    await client.query(
      `insert into classroom_notifications
        (recipient_id, sender_id, classroom_id, type, title, content, is_read, created_at)
       values ($1, $2, $3, 'assignment', $4, $5, $6, now() - ($7 * interval '1 hour'))
       on conflict do nothing`,
      [
        member.student_id,
        teacherId,
        classroom.id,
        "Bài tập mới: Kiểm tra cuối tuần",
        `Cô Nguyễn Thảo đã giao bài tập mới cho ${classroom.name}. Hạn nộp là Chủ nhật.`,
        member.student_id % 3 === 0,
        2 + (member.student_id % 20),
      ],
    );
  }
}

const projects = [
  ["Bộ đề số nguyên", "Số nguyên", 6],
  ["Bộ đề phân số", "Phân số", 6],
  ["Bộ đề hình học", "Hình học", 6],
];
for (let i = 0; i < projects.length; i++) {
  const [name, topic, level] = projects[i];
  const questions = [
    { id: 1, prompt: `${topic}: câu hỏi mẫu 1`, skill: topic, difficulty: "A", options: ["A", "B", "C", "D"], correctAnswer: "A", explanation: "Đáp án minh họa." },
    { id: 2, prompt: `${topic}: câu hỏi mẫu 2`, skill: topic, difficulty: "B", options: ["A", "B", "C", "D"], correctAnswer: "B", explanation: "Đáp án minh họa." },
    { id: 3, prompt: `${topic}: câu hỏi vận dụng`, skill: topic, difficulty: "C", options: ["A", "B", "C", "D"], correctAnswer: "C", explanation: "Đáp án vận dụng." },
  ];
  await client.query(
    `insert into assignment_projects (teacher_id, name, topic, curriculum_level, questions, created_at, updated_at)
     values ($1, $2, $3, $4, $5, now() - ($6 * interval '1 day'), now() - ($7 * interval '1 hour'))`,
    [teacherId, name, topic, level, JSON.stringify(questions), 10 - i * 2, 8 - i * 2],
  );
}

for (const classroom of regularClasses.rows) {
  for (let i = 1; i <= 3; i++) {
    const title = i === 1
      ? "Số nguyên và quy tắc dấu"
      : i === 2
        ? "Phân số – quy đồng và so sánh"
        : "Góc và đường thẳng";
    const result = await client.query(
      `insert into course_lessons
        (teacher_id, classroom_id, lesson_number, title, curriculum_level,
         private_doc_name, private_doc_text, public_doc_name, public_doc_notes,
         lesson_content, mini_test, is_published, created_at, updated_at)
       values ($1, $2, $3, $4, 6, $5, $6, $7, $8, $9, $10, true,
               now() - ($11 * interval '1 day'), now() - ($12 * interval '1 hour'))
       returning id`,
      [
        teacherId,
        classroom.id,
        i,
        title,
        `Giao-an-bai-${i}.docx`,
        `Nội dung giáo án riêng cho ${classroom.name}: mục tiêu, hoạt động mở đầu, ví dụ, luyện tập và đánh giá.`,
        `Tai-lieu-hoc-bai-${i}.pdf`,
        "Tài liệu công khai cho học sinh ôn tập trước và sau buổi học.",
        JSON.stringify({
          objectives: ["Nắm khái niệm", "Làm đúng ví dụ", "Vận dụng trong bài toán"],
          summary: `Bài học ${title} dành cho học sinh lớp ${classroom.label}.`,
          sections: [
            { heading: "Khởi động", content: "Đọc tình huống và dự đoán kết quả." },
            { heading: "Hình thành kiến thức", content: "Quan sát ví dụ, ghi nhớ quy tắc và giải thích." },
            { heading: "Luyện tập", content: "Giải bài theo ba mức độ từ cơ bản đến nâng cao." },
          ],
        }),
        JSON.stringify([
          { id: 1, prompt: "Chọn đáp án đúng", options: ["A", "B", "C"], correctAnswer: "A", explanation: "Căn cứ theo quy tắc đã học." },
          { id: 2, prompt: "Giải bài toán vận dụng", options: ["A", "B", "C"], correctAnswer: "B", explanation: "Phân tích đề trước khi tính." },
        ]),
        20 - i * 4,
        2,
      ],
    );
    const lessonId = result.rows[0].id;
    const members = await client.query(
      "select student_id from classroom_memberships where classroom_id = $1",
      [classroom.id],
    );
    for (const member of members.rows) {
      const score = 72 + ((member.student_id + i * 9) % 24);
      await client.query(
        `insert into course_lesson_progress
          (lesson_id, student_id, score, correct_count, total_questions, completed_at)
         values ($1, $2, $3, $4, 2, now() - ($5 * interval '1 day'))
         on conflict (lesson_id, student_id) do update set
           score = excluded.score,
           correct_count = excluded.correct_count,
           total_questions = excluded.total_questions,
           completed_at = excluded.completed_at`,
        [lessonId, member.student_id, score, score >= 82 ? 2 : 1, (member.student_id + i) % 8],
      );
    }
  }
}

await client.end();
console.log(JSON.stringify({
  regularClasses: regularClasses.rows.length,
  extraClasses: extraIds.length,
  posts: extraIds.length * 2,
  materials: extraIds.length,
  projects: projects.length,
  courseLessons: regularClasses.rows.length * 3,
}));
