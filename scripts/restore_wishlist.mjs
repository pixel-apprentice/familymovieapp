import fs from 'fs';
import { execSync } from 'child_process';

const token = execSync('gcloud auth print-access-token', { encoding: 'utf-8' }).trim();
const baseUrl = 'https://firestore.googleapis.com/v1/projects/family-movie-night-a0ee5/databases/movienight/documents';

// Check existing movies in database:
const res = await fetch(`${baseUrl}/movies?pageSize=300`, {
  headers: { 'Authorization': `Bearer ${token}` }
});
const data = await res.json();
const existingDocs = data.documents || [];
console.log(`Currently in Firestore database:movienight: ${existingDocs.length} movies`);

const existingTitles = new Set(existingDocs.map(d => d.fields?.title?.stringValue?.toLowerCase().trim()));

const queueMovies = [
  {
    title: "Big",
    pickedBy: "Dad",
    tmdbId: 2280,
    status: "wishlist",
    date: "2026-03-21",
    poster_url: "https://image.tmdb.org/t/p/w500/eWhCDJiwxvx3YXkAFRiHjimnF0j.jpg",
    trailerKey: "YM8zgY7sG_g",
    genres: ["Fantasy", "Drama", "Comedy"],
    summary: "When a young boy makes a wish at a carnival machine to be big, he wakes up the following morning to find he has grown into a 30-year-old man."
  },
  {
    title: "The Family Plan 2",
    pickedBy: "Simone",
    tmdbId: 1363123,
    status: "wishlist",
    date: "2026-03-21",
    poster_url: "https://image.tmdb.org/t/p/w500/semFxuYx6HcrkZzslgAkBqfJvZk.jpg",
    trailerKey: "dqolYtJGuf4",
    genres: ["Action", "Comedy"],
    summary: "Now that Dan's assassin days are behind him, all he wants for Christmas is quality time with his kids. But when he learns his daughter has plans of her own, Dan decides to take the family on a European road trip."
  },
  {
    title: "What About Bob?",
    pickedBy: "Dad",
    tmdbId: 10276,
    status: "wishlist",
    date: "2026-03-21",
    poster_url: "https://image.tmdb.org/t/p/w500/pFCrGGGhV5xeAdvEysv6aSv8T13.jpg",
    trailerKey: "ptmP1lziJw4",
    genres: ["Comedy"],
    summary: "Before going on vacation, self-involved psychiatrist Dr. Leo Marvin has the misfortune of taking on a new patient: Bob Wiley. An exemplar of neediness and a compendium of phobias, Bob follows Marvin to his family's country house."
  },
  {
    title: "Toy Story 5",
    pickedBy: "Jack",
    tmdbId: 1084244,
    status: "wishlist",
    date: "2026-06-26",
    poster_url: "https://image.tmdb.org/t/p/w500/sfQtVlIHljToOwYjhe21KPGzZWK.jpg",
    trailerKey: "QftAW9TTmuQ",
    genres: ["Animation", "Family", "Comedy", "Adventure"],
    summary: "When Bonnie receives a Lilypad tablet as a gift and becomes obsessed, Buzz, Woody, Jessie and the rest of the gang's jobs are made exponentially harder as they have to go head-to-head with all-new electronics for play time."
  },
  {
    title: "Ocean's Twelve",
    pickedBy: "Dad",
    tmdbId: 163,
    status: "wishlist",
    date: "2026-03-21",
    poster_url: "https://image.tmdb.org/t/p/w500/pE5anFf7nf6ah7V3VRezQ1KSovi.jpg",
    trailerKey: "ATHwwFhB-UQ",
    genres: ["Thriller", "Crime"],
    summary: "Despite pulling off one of the biggest heists in Las Vegas history and splitting the $160 million take, each member of Danny Ocean's crew has retired to a separate corner of the globe to live a normal life."
  },
  {
    title: "Back to the Future Part III",
    pickedBy: "Jack",
    tmdbId: 196,
    status: "wishlist",
    date: "2026-06-08",
    poster_url: "https://image.tmdb.org/t/p/w500/crzoVQnMzIrRfHtQw0tLBirNfVg.jpg",
    trailerKey: "DTdBq1fQOBU",
    genres: ["Adventure", "Comedy", "Science Fiction"],
    summary: "The final installment finds Marty digging the trusty DeLorean out of a mineshaft and looking for Doc in the Wild West of 1885. But when their time machine breaks down, the travelers are stranded in a land of spurs."
  },
  {
    title: "The Breadwinner",
    pickedBy: "Simone",
    tmdbId: 1440050,
    status: "wishlist",
    date: "2026-03-14",
    poster_url: "https://image.tmdb.org/t/p/w500/4apG9Xk6HQvV48JKEjSUeiebju7.jpg",
    trailerKey: "m76VzoDfQWQ",
    genres: ["Comedy", "Family"],
    summary: "After his wife Katie lands a once-in-a-lifetime deal on Shark Tank that takes her on a prolonged business trip - lifelong breadwinner Nate Wilcox now has to fend for his family as a first-time stay-at-home dad."
  },
  {
    title: "Cinderella",
    pickedBy: "Mom",
    tmdbId: 11224,
    status: "wishlist",
    date: "2026-05-18",
    poster_url: "https://image.tmdb.org/t/p/w500/4nssBcQUBadCTBjrAkX46mVEKts.jpg",
    trailerKey: "rPTMApBFfcI",
    genres: ["Family", "Fantasy", "Animation", "Romance"],
    summary: "Cinderella has faith her dreams of a better life will come true. With help from her loyal mice friends and a wave of her Fairy Godmother's wand, Cinderella's rags are magically turned into a glorious gown and off she goes to the Royal Ball."
  },
  {
    title: "Michael",
    pickedBy: "Simone",
    tmdbId: 936075,
    status: "wishlist",
    date: "2026-06-26",
    poster_url: "https://image.tmdb.org/t/p/w500/dueFqKLvjftnELZaGYwY7xinfaI.jpg",
    genres: ["Music", "Drama"],
    summary: "The story of Michael Jackson, one of the most influential artists the world has ever known, and his life beyond the music. His journey from the discovery of his extraordinary talent as the lead of the Jackson Five, to the visionary artist whose creative ambition fueled a relentless pursuit to become the biggest entertainer in the world."
  },
  {
    title: "The Sheep Detectives",
    pickedBy: "Mom",
    tmdbId: 1301421,
    status: "wishlist",
    date: "2026-06-26",
    poster_url: "https://image.tmdb.org/t/p/w500/iKy5460GdsoknM8ppmGlJbKxAKa.jpg",
    trailerKey: "826SRt1CFbg",
    genres: ["Comedy", "Family", "Mystery"],
    summary: "George Hardy is a shepherd who reads detective novels to his beloved sheep every night, assuming they can't possibly understand. But when a mysterious incident disrupts peace on the farm, the sheep realize they must band together to solve it."
  }
];

let added = 0;
for (const movie of queueMovies) {
  if (existingTitles.has(movie.title.toLowerCase().trim())) {
    console.log(`Movie "${movie.title}" already exists, skipping.`);
    continue;
  }

  const payload = {
    fields: {
      title: { stringValue: movie.title },
      pickedBy: { stringValue: movie.pickedBy },
      status: { stringValue: movie.status },
      tmdbId: { integerValue: movie.tmdbId.toString() },
      date: { stringValue: movie.date },
      poster_url: { stringValue: movie.poster_url },
      summary: { stringValue: movie.summary },
      genres: {
        arrayValue: {
          values: movie.genres.map(g => ({ stringValue: g }))
        }
      },
      ratings: { mapValue: { fields: {} } }
    }
  };

  if (movie.trailerKey) {
    payload.fields.trailerKey = { stringValue: movie.trailerKey };
  }

  const postRes = await fetch(`${baseUrl}/movies`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!postRes.ok) {
    console.error(`Failed to add "${movie.title}":`, postRes.status, await postRes.text());
  } else {
    console.log(`✓ Added "${movie.title}" (Picked by: ${movie.pickedBy})`);
    added++;
  }
}

console.log(`\nSuccessfully added ${added} queue movies to Firestore!`);
