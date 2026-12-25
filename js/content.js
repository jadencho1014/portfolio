// Everything the site says lives here. Edit this file to change the words;
// the 3D line, the strip map, the panels and the List view all read from it.

export const person = {
  name: 'Jaden Cho',
  fullName: 'Jaden (Wonjae) Cho',
  tagline: 'Software engineer. Computer Science at the University of Waterloo.',
  email: 'j9cho@uwaterloo.ca',
  links: [
    { label: 'GitHub', href: 'https://github.com/jadencho1014' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/jadencho1014' },
  ],
  // Put a PDF next to index.html (without your phone number) and set this to
  // 'resume.pdf' to show a "Resume" link everywhere. Left empty, it is hidden.
  resume: '',
};

export const skills = [
  { group: 'Languages', items: 'Ruby, TypeScript, JavaScript, Python, Java, C++, C#, C, Swift, SQL, HTML/CSS' },
  { group: 'Frameworks', items: 'React, Next.js, Node.js, Ruby on Rails, FastAPI, GraphQL, TypeORM, SwiftUI' },
  { group: 'Data and infrastructure', items: 'PostgreSQL, MySQL, MongoDB, Redis, Docker, AWS, Firebase' },
];

// Stations, in the order the train meets them. `u` is where each one sits
// along the track, from 0 (start) to 1 (end of the line).
export const stations = [
  {
    id: 'uw',
    u: 0.035,
    sign: 'University of Waterloo',
    short: 'Waterloo',
    when: 'Sep 2022 to now',
    where: 'Waterloo, ON',
    title: 'Bachelor of Computer Science',
    lede: 'Fourth year, with a minor in Combinatorics and Optimization. Every co-op term took me out along this line, and every one brought me back here.',
    stat: { value: '4A', label: 'fourth year, first term' },
    sections: [
      { heading: 'What I work in', skills: true },
    ],
    links: 'person',
  },
  {
    id: 'yard',
    u: 0.27,
    sign: 'Project Yard',
    short: 'Projects',
    when: 'Side projects',
    where: 'Built on my own time',
    title: 'Two things I built to learn how they work',
    lede: 'A consensus store written from scratch, and a degree planner for Waterloo students.',
    stat: { value: '~275 ms', label: 'median leader failover in my Raft store', note: 'Benchmarked on 3, 5 and 7-node clusters.' },
    sections: [
      {
        heading: 'Raft key-value store',
        points: [
          'Implemented the Raft consensus protocol in Go: leader election, log replication, persistence and crash recovery, linearizable reads, and log compaction with snapshots.',
          'Built a gRPC client API with leader redirection and retries, tested by a multi-process fault-injection suite that kills nodes and partitions the network.',
          'Measured throughput, latency and recovery time, with structured logging and Prometheus metrics throughout.',
        ],
        tech: ['Go', 'gRPC', 'Prometheus'],
        game: 'election',
      },
      {
        heading: 'AI Academic Advisor',
        points: [
          'A full-stack degree planner with JWT sign-in, a synced UW course catalog and a term schedule that knows about co-op, in React, FastAPI and PostgreSQL.',
          'Reads transcript PDFs for grades and GPA, so the OpenAI-powered advisor grounds its course suggestions in each student’s record.',
          'Deployed across Cloudflare, Google Cloud Run and Supabase, with the backend in Docker.',
        ],
        tech: ['React', 'FastAPI', 'PostgreSQL', 'OpenAI', 'Docker'],
      },
    ],
  },
  {
    id: 'infotech',
    u: 0.50,
    sign: 'London: Info-Tech',
    short: 'Info-Tech',
    city: 'London',
    when: 'Jan to Apr 2024',
    where: 'London, ON',
    title: 'Software Engineer at Info-Tech Research Group',
    lede: 'Survey data in, client-ready reports out.',
    sections: [
      {
        points: [
          'Ran backend work in Ruby on Rails that processed survey data and got finished reports to client companies.',
          'Built interactive surveys in HTML, Tailwind CSS and JavaScript that produce accessible PDF reports.',
          'Wrote SQL against MySQL to pull the survey data that the analysis and reports were built on.',
        ],
        tech: ['Ruby on Rails', 'MySQL', 'JavaScript', 'Tailwind CSS'],
      },
    ],
  },
  {
    id: 'magnet',
    u: 0.74,
    sign: 'Waterloo: Magnet Forensics',
    short: 'Magnet',
    city: 'Waterloo',
    when: 'Jan 2025 to Apr 2026',
    where: 'Waterloo, ON',
    title: 'Software Engineer at Magnet Forensics',
    lede: 'Sign-in, caching and a production app for teams that work with Graykey devices.',
    sections: [
      {
        points: [
          'Architected the backend for single sign-on across Graykey devices, with PostgreSQL, GraphQL and TypeORM.',
          'Built a Redis caching layer for the internal Device Map tool. It cut database load on geospatial queries and ended the AWS Lambda timeouts and API rate limiting.',
          'Built the frontend and backend of Fastrak, a production app that streamlines core business workflows.',
        ],
        tech: ['PostgreSQL', 'GraphQL', 'TypeORM', 'Redis', 'AWS Lambda'],
      },
    ],
    game: 'cache',
  },
  {
    id: 'next',
    u: 0.975,
    sign: 'San Francisco: Atomus',
    short: 'Atomus',
    city: 'San Francisco',
    when: 'Starting Jan 2027',
    where: 'San Francisco, CA',
    title: 'Incoming SWE at Atomus',
    lede: 'My next co-op term, as a software engineer in San Francisco. This station is still under construction: the track is laid, and there will be more to say here once I have started.',
    sections: [],
    links: 'contact',
  },
];

export const games = {
  election: {
    title: 'Leader election',
    station: 'yard',
    blurb: 'The leader just crashed. Pick the node that can win the vote, five times, as fast as you can.',
  },
  cache: {
    title: 'Cache it',
    station: 'magnet',
    blurb: 'Map requests are pouring in. Keep the hot regions in the cache before the database times out.',
  },
};
