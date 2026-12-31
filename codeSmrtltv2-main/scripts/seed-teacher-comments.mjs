import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });
const databaseUrl = process.env.SUPABASE_DATABASE_URL
  ?.replace(/[?&]sslrootcert=[^&]*=?/, "")
  .replace(/[?&]sslmode=[^&]*=?/, "")
  .replace("?&", "?")
  .replace(/\?$/, "");
const client = new pg.Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
await client.connect();

const teacher = (await client.query(
  "select id from users where email = $1",
  ["giaovien.thao.2026@smartlotus.local"],
)).rows[0];
const students = (await client.query(
  "select id, display_name from users where email like 'hs6%@smartlotus.local' order by id limit 6",
)).rows;
const posts = (await client.query(
  `select p.id, p.title
   from classroom_posts p
   join classrooms c on c.id = p.classroom_id
   where c.teacher_id = $1
   order by p.id`,
  [teacher.id],
)).rows;

for (let i = 0; i < posts.length; i++) {
  const post = posts[i];
  const student = students[i % students.length];
  await client.query(
    `insert into classroom_comments (post_id, author_id, content, created_at)
     values ($1, $2, $3, now() - ($4 * interval '1 hour'))`,
    [
      post.id,
      student.id,
      i % 2 === 0
        ? "Em đã xem mục tiêu của buổi học và sẽ chuẩn bị ví dụ thử."
        : "Em mong được làm thêm một bài vận dụng tương tự buổi sau.",
      1 + i,
    ],
  );
  await client.query(
    `insert into classroom_comments (post_id, author_id, content, created_at)
     values ($1, $2, $3, now() - ($4 * interval '1 hour'))`,
    [post.id, teacher.id, "Cô đã ghi nhận. Các em đọc kỹ ví dụ và đưa ra cách giải ngắn gọn.", i],
  );
}

await client.end();
console.log(JSON.stringify({ posts: posts.length, comments: posts.length * 2 }));
