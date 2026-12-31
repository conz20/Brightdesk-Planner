// Ready-made plans to start from, and plans of your own that are kept as templates.
((root, factory) => {
  const work = typeof module === 'object' && module.exports ? require('./planner-work') : root.BrightdeskPlannerWork;
  const api = factory(work);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrightdeskPlannerTemplates = api;
})(typeof window === 'undefined' ? globalThis : window, work => {
  'use strict';

  const START = '2001-01-01';
  const newId = () => globalThis.crypto.randomUUID();

  // Each task: its name, the first day, how many days, and more. "after" names the tasks it waits for.
  const READY = [
    {
      id: 'project',
      name: 'Simple project',
      about: 'From the first idea to handing it over',
      group: 'Work',
      more: 'A clear path for a small project: agree on the goal, do the work, hand it over and look back.',
      inside: ['Three buckets: Start, Work and Finish', 'Eight tasks that wait for each other', 'A milestone for handing over'],
      words: 'simple basic',
      labels: { blue: 'Decision', orange: 'Needs help' },
      buckets: {
        Start: [
          ['Agree on the goal', 0, 2, { high: true, labels: ['blue'] }],
          ['Choose the team', 2, 1],
          ['Make a budget', 2, 3, { after: ['Agree on the goal'] }]
        ],
        Work: [
          [
            'Make the first version',
            5,
            8,
            {
              after: ['Make a budget'],
              steps: ['List the parts', 'Share out the work', 'Put it together']
            }
          ],
          ['Ask people to try it', 13, 4, { after: ['Make the first version'] }],
          ['Improve it', 17, 5, { after: ['Ask people to try it'] }]
        ],
        Finish: [
          ['Ready to hand over', 21, 1, { milestone: true, after: ['Improve it'] }],
          ['Look back at what went well', 22, 1, { after: ['Ready to hand over'] }]
        ]
      }
    },
    {
      id: 'launch',
      name: 'Product launch',
      about: 'Get something new ready and tell people about it',
      group: 'Work',
      more: 'Bring a new product out on the right day, with the product and the message ready together.',
      inside: ['Buckets for the product, the message and the launch', 'Launch day as a milestone', 'Labels for marketing and for what must not slip'],
      words: 'marketing release',
      labels: { purple: 'Marketing', green: 'Product', red: 'Must not slip' },
      buckets: {
        Product: [
          ['Finish the product', 0, 14, { high: true, labels: ['green', 'red'] }],
          ['Test everything', 14, 5, { after: ['Finish the product'], labels: ['green'] }]
        ],
        Message: [
          ['Decide who it is for', 0, 3, { labels: ['purple'] }],
          ['Write the web page', 3, 6, { after: ['Decide who it is for'], labels: ['purple'] }],
          ['Take pictures', 5, 4, { labels: ['purple'] }],
          ['Prepare the email', 9, 3, { after: ['Write the web page'], labels: ['purple'] }]
        ],
        Launch: [
          [
            'Launch day',
            18,
            1,
            {
              milestone: true,
              high: true,
              after: ['Test everything', 'Prepare the email']
            }
          ],
          ['Answer questions', 19, 5, { after: ['Launch day'] }],
          ['Count the results', 24, 2, { after: ['Answer questions'] }]
        ]
      }
    },
    {
      id: 'event',
      name: 'Event',
      about: 'A party, a meeting or a fair',
      group: 'Events',
      more: 'Everything for a party, a meeting or a fair, from choosing a place to saying thank you.',
      inside: ['Before the event, on the day and afterwards', 'Checklists for food and for the room', 'Labels for what to pay and what is booked'],
      words: 'party meeting fair',
      labels: { orange: 'To pay', teal: 'Booked' },
      buckets: {
        'Before the event': [
          ['Choose a day and a place', 0, 3, { high: true }],
          ['Book the place', 3, 2, { after: ['Choose a day and a place'], labels: ['orange'] }],
          ['Send the invitations', 5, 2, { after: ['Book the place'] }],
          [
            'Order food and drink',
            14,
            3,
            {
              labels: ['orange'],
              steps: ['Ask about allergies', 'Count the guests', 'Place the order']
            }
          ]
        ],
        'On the day': [
          [
            'The event',
            28,
            1,
            {
              milestone: true,
              after: ['Order food and drink', 'Send the invitations']
            }
          ],
          ['Set up the room', 27, 1, { steps: ['Tables and chairs', 'Sound', 'Signs'] }]
        ],
        Afterwards: [
          ['Clean up', 29, 1, { after: ['The event'] }],
          ['Thank everyone', 30, 2, { after: ['The event'] }]
        ]
      }
    },
    {
      id: 'sprints',
      name: 'Software team',
      about: 'A backlog and two sprints of two weeks',
      group: 'Work',
      more: 'A board for a software team, with ideas, work, tests and two sprints of two weeks.',
      inside: ['Two sprints of two weeks', 'Points for every task', 'Labels for bugs, new features and upkeep'],
      words: 'agile scrum development',
      labels: { red: 'Bug', green: 'New feature', grey: 'Upkeep' },
      sprints: 2,
      fields: [{ name: 'Points', type: 'number' }],
      buckets: {
        Ideas: [['Dark colours', null, 0, { labels: ['green'] }]],
        Build: [
          ['Sign-up page', null, 0, { labels: ['green'], sprint: 0, points: 5 }],
          ['Search', null, 0, { labels: ['green'], sprint: 0, points: 8 }],
          ['Slow start', null, 0, { labels: ['red'], high: true, sprint: 0, points: 3 }],
          ['Settings page', null, 0, { labels: ['green'], sprint: 1, points: 5 }],
          ['Update the libraries', null, 0, { labels: ['grey'], sprint: 1, points: 2 }]
        ],
        Test: [
          ['New password', null, 0, { labels: ['green'], sprint: 0, points: 3 }],
          ['Wrong date on the bill', null, 0, { labels: ['red'], sprint: 0, points: 1 }]
        ],
        Done: [['Plan the first sprint', null, 0, { labels: ['grey'], sprint: 0, points: 1 }]]
      }
    },
    {
      id: 'welcome',
      name: 'New team member',
      about: 'The first month of someone new',
      group: 'Work',
      more: 'Give a new person in the team a good first month, without forgetting anything.',
      inside: ['Before day one, the first week and the first month', 'The first day as a milestone', 'Who to meet and what to read'],
      words: 'onboarding hiring employee',
      labels: { blue: 'To read', green: 'To meet' },
      buckets: {
        'Before day one': [
          ['Order a computer', 0, 5, { high: true }],
          ['Make accounts', 3, 2],
          ['Tell the team', 4, 1]
        ],
        'First week': [
          ['First day', 7, 1, { milestone: true, after: ['Order a computer', 'Make accounts'] }],
          ['Meet everyone', 7, 5, { labels: ['green'] }],
          ['Read the handbook', 8, 3, { labels: ['blue'] }]
        ],
        'First month': [
          ['First own task', 14, 5],
          ['Talk about how it is going', 28, 1, { labels: ['green'] }]
        ]
      }
    },
    {
      id: 'moving',
      name: 'Moving house',
      about: 'Everything from boxes to new keys',
      group: 'Home',
      more: 'Move house calmly: what to do a month before, a week before and on the day.',
      inside: ['A month before, the week before and moving day', 'A checklist for changing your address', 'What to pay and what not to forget'],
      words: 'house relocation',
      labels: { orange: 'To pay', red: 'Do not forget' },
      buckets: {
        'A month before': [
          ['Choose a moving company', 0, 5, { labels: ['orange'] }],
          ['Give away what you do not need', 0, 14],
          [
            'Change your address',
            7,
            7,
            {
              labels: ['red'],
              steps: ['Bank', 'Work', 'Doctor', 'Electricity and internet']
            }
          ]
        ],
        'The week before': [
          ['Pack the boxes', 21, 6, { steps: ['Books', 'Kitchen', 'Clothes'] }],
          ['Pack a bag for the first night', 26, 1]
        ],
        'Moving day': [
          [
            'Moving day',
            28,
            1,
            {
              milestone: true,
              after: ['Pack the boxes', 'Choose a moving company']
            }
          ],
          ['Read the meters', 28, 1, { labels: ['red'] }],
          ['Unpack', 29, 5, { after: ['Moving day'] }]
        ]
      }
    },
    {
      id: 'week',
      name: 'Work that comes back',
      about: 'Tasks for every day, week and month',
      group: 'Home',
      more: 'Tasks that come back by themselves every day, week or month.',
      inside: ['Every day, every week and every month', 'Tasks that return when they are done'],
      words: 'routine recurring repeat',
      labels: {},
      buckets: {
        'Every day': [
          ['Look through messages', 0, 1, { repeat: { unit: 'weekday' } }],
          ['Tidy the desk', 0, 1, { repeat: { unit: 'weekday' } }],
          ['Plan tomorrow', 0, 1, { repeat: { unit: 'weekday' } }]
        ],
        'Every week': [
          ['Team meeting', 0, 1, { repeat: { unit: 'week' } }],
          ['Plan next week', 4, 1, { repeat: { unit: 'week' } }],
          ['Water the plants', 2, 1, { repeat: { unit: 'week' } }]
        ],
        'Every month': [
          ['Send invoices', 27, 1, { repeat: { unit: 'month' }, high: true }],
          ['Check the budget', 28, 1, { repeat: { unit: 'month' } }],
          ['Order supplies', 20, 1, { repeat: { unit: 'month' } }]
        ]
      }
    },
    {
      id: 'content',
      name: 'Writing and posts',
      about: 'Follow every text from idea to published',
      group: 'Work',
      more: 'Follow every article, post and newsletter from the first idea until it is published.',
      inside: ['Ideas, Writing, To check and Published', 'Labels for posts, articles and newsletters', 'Where each text goes'],
      words: 'editorial social media blog',
      labels: { pink: 'Social post', sky: 'Article', yellow: 'Newsletter' },
      fields: [
        {
          name: 'Where',
          type: 'choice',
          options: ['Website', 'Email', 'Social media']
        }
      ],
      buckets: {
        Ideas: [
          ['Five tips from customers', null, 0, { labels: ['sky'] }],
          ['A day in the workshop', null, 0, { labels: ['pink'] }],
          ['Questions people often ask', null, 0, { labels: ['sky'] }]
        ],
        Writing: [
          ['Monthly newsletter', 0, 5, { labels: ['yellow'], repeat: { unit: 'month' } }],
          ['Behind the scenes', 2, 3, { labels: ['pink'] }]
        ],
        'To check': [['Spring offer', 4, 2, { labels: ['yellow'], high: true, steps: ['Read it aloud', 'Check names and prices', 'Choose a picture'] }]],
        Published: [['Who we are', null, 0, { labels: ['sky'] }]]
      }
    },
    {
      id: 'campaign',
      name: 'Marketing campaign',
      about: 'From the idea to counting the results',
      group: 'Work',
      more: 'Plan a campaign from the first idea to the last figure, with texts, pictures and the budget in step.',
      inside: ['Plan, Make, Run and Learn', 'The start as a milestone', 'Labels for each channel'],
      words: 'advertising social media promotion',
      labels: { pink: 'Social media', sky: 'Email', orange: 'Print', green: 'Budget' },
      buckets: {
        Plan: [
          ['Decide what we want to reach', 0, 2, { high: true }],
          ['Choose the people we talk to', 2, 2, { after: ['Decide what we want to reach'] }],
          ['Set the budget', 2, 3, { labels: ['green'] }]
        ],
        Make: [
          ['Write the message', 4, 4, { after: ['Choose the people we talk to'] }],
          ['Take photos', 6, 4, { labels: ['pink', 'orange'], steps: ['Choose a place', 'Ask two customers', 'Pick the best ten'] }],
          ['Design the poster', 10, 4, { after: ['Take photos'], labels: ['orange'] }],
          ['Prepare the email', 10, 3, { after: ['Write the message'], labels: ['sky'] }]
        ],
        Run: [
          ['Campaign starts', 16, 1, { milestone: true, high: true, after: ['Design the poster', 'Prepare the email'] }],
          ['Post twice a week', 16, 21, { labels: ['pink'] }]
        ],
        Learn: [
          ['Count visitors and sales', 37, 3, { after: ['Post twice a week'] }],
          ['Write down what to do better', 40, 1, { after: ['Count visitors and sales'] }]
        ]
      }
    },
    {
      id: 'renovation',
      name: 'Renovation',
      about: 'A new kitchen or bathroom, step by step',
      group: 'Home',
      more: 'Renovate a room in the right order, so nobody has to wait for a pipe or a tile.',
      inside: ['Plan, Build and Finish', 'Trades that wait for each other', 'Labels for what to order and who comes'],
      words: 'construction kitchen bathroom building house',
      labels: { orange: 'To order', blue: 'Electrician', teal: 'Plumber' },
      buckets: {
        Plan: [
          ['Measure the room', 0, 1, { high: true }],
          ['Get three prices', 1, 7, { after: ['Measure the room'] }],
          ['Order cupboards and tiles', 8, 3, { after: ['Get three prices'], labels: ['orange'] }]
        ],
        Build: [
          ['Take out the old kitchen', 28, 2, { steps: ['Turn off the water', 'Turn off the power', 'Order a skip'] }],
          ['New pipes', 30, 2, { after: ['Take out the old kitchen'], labels: ['teal'] }],
          ['New cables and sockets', 32, 2, { after: ['Take out the old kitchen'], labels: ['blue'] }],
          ['Tiles and paint', 34, 4, { after: ['New pipes', 'New cables and sockets'] }]
        ],
        Finish: [
          ['Put in the cupboards', 38, 3, { after: ['Tiles and paint', 'Order cupboards and tiles'] }],
          ['First dinner', 42, 1, { milestone: true, after: ['Put in the cupboards'] }],
          ['Pay the last bills', 43, 5, { after: ['First dinner'] }]
        ]
      }
    },
    {
      id: 'study',
      name: 'School term',
      about: 'Tests, essays and projects of one term',
      group: 'School',
      more: 'See every test, essay and project of a term, and start early enough.',
      inside: ['A bucket for each subject', 'Tests as milestones', 'Steps for the long essay'],
      words: 'university student semester homework',
      labels: { red: 'Test', yellow: 'Essay', green: 'Project' },
      buckets: {
        English: [
          ['Read the novel', 0, 14],
          ['Long essay', 14, 14, { labels: ['yellow'], after: ['Read the novel'], high: true, steps: ['Choose a question', 'Write a plan', 'First draft', 'Correct it'] }]
        ],
        Maths: [
          ['Practise ten problems', 1, 1, { repeat: { unit: 'week' } }],
          ['Maths test', 35, 1, { milestone: true, labels: ['red'] }]
        ],
        Science: [
          ['Plan the experiment', 3, 4, { labels: ['green'] }],
          ['Do the experiment', 10, 10, { labels: ['green'], after: ['Plan the experiment'] }],
          ['Write the report', 21, 6, { labels: ['green'], after: ['Do the experiment'] }]
        ],
        History: [
          ['Make a timeline', 7, 5],
          ['History test', 42, 1, { milestone: true, labels: ['red'], after: ['Make a timeline'] }]
        ]
      }
    },
    {
      id: 'fundraiser',
      name: 'Fundraiser',
      about: 'Collect money for a club, a school or a good cause',
      group: 'Events',
      more: 'Raise money for a club, a school or a good cause, and thank everyone who helped.',
      inside: ['Prepare, Ask, On the day and Thank you', 'Who to ask and what they gave', 'Counting the money together'],
      words: 'charity donations nonprofit school club',
      labels: { purple: 'Sponsor', orange: 'To pay', green: 'Helpers' },
      buckets: {
        Prepare: [
          ['Agree on the goal', 0, 2, { high: true }],
          ['Check the rules for collecting', 2, 3],
          ['Find ten helpers', 3, 10, { labels: ['green'] }]
        ],
        Ask: [
          ['Write to local shops', 5, 7, { labels: ['purple'], after: ['Agree on the goal'] }],
          ['Prizes for the raffle', 10, 10, { labels: ['purple'] }]
        ],
        'On the day': [
          ['Fundraising day', 35, 1, { milestone: true, after: ['Find ten helpers', 'Prizes for the raffle'] }],
          ['Count the money', 35, 1, { steps: ['Two people count', 'Write it down', 'Take it to the bank'] }]
        ],
        'Thank you': [
          ['Tell everyone the result', 36, 2, { after: ['Fundraising day'] }],
          ['Thank sponsors and helpers', 38, 4, { after: ['Fundraising day'] }]
        ]
      }
    },
    // Its words come from the briefing in DeckCraft (MIT, see THIRD_PARTY_NOTICES.md).
    {
      id: 'weekly-briefing',
      name: 'Weekly briefing',
      about: 'What changed, what is stuck and who does the next thing',
      group: 'Work',
      more: 'Run a short weekly check-in from one board: what is done, what needs a decision and what comes next.',
      inside: ['Shipped, Still open and Next', 'Decisions stand out', 'One risk to retire every week'],
      words: 'meeting status check-in artcraft deckcraft',
      labels: { orange: 'Decision', red: 'Risk', green: 'Learned' },
      buckets: {
        'Shipped since last time': [
          ['One concrete change', 0, 2],
          ['Write down what we learned', 1, 1, { labels: ['green'] }]
        ],
        'Still open': [
          ['The decision we need', 0, 1, { high: true, labels: ['orange'] }],
          ['Pick the one risk to retire', 0, 2, { labels: ['red'] }]
        ],
        Next: [
          ['Say who owns it', 2, 1, { after: ['The decision we need'] }],
          ['Do the next thing', 3, 3, { steps: ['Who does it', 'By when', 'How we know it is done'] }],
          ['Bring one number and one question', 6, 1]
        ]
      }
    },
    {
      id: 'goals',
      name: 'Goals for the quarter',
      about: 'A few goals, how you measure them and the work behind them',
      group: 'Work',
      more: 'Choose three goals for the next three months, say how you will measure each one and plan the work behind it.',
      inside: ['A column for every goal', 'A result to measure for each', 'A check in the middle and at the end'],
      words: 'objectives okr key results strategy targets',
      labels: { purple: 'Result to measure', blue: 'Work', green: 'Check' },
      buckets: {
        'Happier customers': [
          ['Rating of 4.5 out of 5', 89, 1, { labels: ['purple'], milestone: true }],
          ['Answer every message within a day', 0, 30, { labels: ['blue'], high: true }],
          ['Ask ten customers what is missing', 7, 14, { labels: ['blue'] }]
        ],
        'More orders': [
          ['400 orders a month', 89, 1, { labels: ['purple'], milestone: true }],
          ['New photos for the shop', 3, 12, { labels: ['blue'] }],
          ['Offer for returning customers', 15, 20, { labels: ['blue'], after: ['New photos for the shop'] }]
        ],
        'A stronger team': [
          ['Two people can do every job', 89, 1, { labels: ['purple'], milestone: true }],
          ['Write down how each job works', 5, 25, { labels: ['blue'], steps: ['Till', 'Packing', 'Orders'] }]
        ],
        'Look at it together': [
          ['Halfway check', 45, 1, { labels: ['green'] }],
          ['What did we reach?', 88, 1, { labels: ['green'], after: ['Halfway check'] }]
        ]
      }
    },
    {
      id: 'project-review',
      name: 'Look back at a project',
      about: 'What went well, what did not and what to do differently',
      group: 'Work',
      more: 'Sit down together after a project, collect what everyone saw and turn the best ideas into work.',
      inside: ['What went well and what did not', 'Ideas for the next project', 'Actions with a date'],
      words: 'retrospective lessons learned review post-mortem',
      labels: { green: 'Keep', red: 'Stop', blue: 'Try' },
      buckets: {
        'What went well': [
          ['Short talks every morning', null, 0, { labels: ['green'] }],
          ['The customer saw it early', null, 0, { labels: ['green'] }]
        ],
        'What did not': [
          ['The parts came too late', null, 0, { labels: ['red'], high: true }],
          ['Too many people in one meeting', null, 0, { labels: ['red'] }]
        ],
        'What we learned': [
          ['Order long before we need it', null, 0, { labels: ['blue'] }],
          ['One person decides', null, 0, { labels: ['blue'] }]
        ],
        'What we will do': [
          ['Make a list of parts that take long', 2, 5],
          ['Share this with the other teams', 5, 3],
          ['Check whether it helped', 60, 1, { milestone: true }]
        ]
      }
    },
    {
      id: 'sprint-review',
      name: 'Look back at a sprint',
      about: 'Start, stop and keep, in half an hour',
      group: 'Work',
      more: 'A quick look back for a software team at the end of two weeks: what to start, stop and keep.',
      inside: ['Start, Stop and Keep', 'Two promises for the next sprint', 'Short enough for every two weeks'],
      words: 'retrospective agile scrum software team',
      labels: { green: 'Keep', red: 'Stop', blue: 'Start' },
      buckets: {
        Start: [
          ['Test on an old computer too', null, 0, { labels: ['blue'] }],
          ['Write the note before the code', null, 0, { labels: ['blue'] }]
        ],
        Stop: [
          ['New work in the last two days', null, 0, { labels: ['red'], high: true }],
          ['Leaving questions unanswered', null, 0, { labels: ['red'] }]
        ],
        Keep: [
          ['Working in pairs on hard parts', null, 0, { labels: ['green'] }],
          ['A quiet Wednesday', null, 0, { labels: ['green'] }]
        ],
        'Promises for next time': [
          ['Nothing new after Wednesday', 1, 13],
          ['Every question gets an answer the same day', 1, 13]
        ]
      }
    },
    {
      id: 'training',
      name: 'Training plan',
      about: 'Teach a group something new, from the first idea to the last question',
      group: 'Work',
      more: 'Plan a training for your team: what they need, the material, the days and what they can do afterwards.',
      inside: ['Find out, Prepare, Train and Follow up', 'Material and a trial run', 'A check one month later'],
      words: 'course learning workshop onboarding skills teacher',
      labels: { purple: 'Material', orange: 'Book', green: 'Training day' },
      buckets: {
        'Find out': [
          ['Ask what people want to learn', 0, 5, { high: true }],
          ['Decide what they can do at the end', 5, 2, { after: ['Ask what people want to learn'] }]
        ],
        Prepare: [
          ['Write the exercises', 7, 8, { labels: ['purple'], steps: ['One easy one', 'One from real work', 'One hard one'] }],
          ['Book the room', 7, 2, { labels: ['orange'] }],
          ['Trial run with two people', 16, 1, { after: ['Write the exercises'] }]
        ],
        Train: [
          ['First day', 21, 1, { labels: ['green'], milestone: true, after: ['Trial run with two people'] }],
          ['Second day', 28, 1, { labels: ['green'], milestone: true, after: ['First day'] }]
        ],
        'Follow up': [
          ['Ask how it was', 29, 2],
          ['Do people use it?', 58, 2, { after: ['Second day'] }]
        ]
      }
    }
  ];

  // A ready-made plan is written down as a plan that begins on one fixed day, just like your own templates.
  function write({ name, labels, fields = [], sprints = 0, buckets }) {
    const plan = {
      title: name,
      labelNames: labels,
      fields: fields.map(field => ({ ...field, id: newId() })),
      sprints: Array.from({ length: sprints }, (_, index) => ({
        id: newId(),
        name: `Sprint ${index + 1}`,
        start: work.shiftDay(START, index * 14),
        end: work.shiftDay(START, index * 14 + 13)
      })),
      buckets: Object.keys(buckets).map((title, order) => ({
        id: newId(),
        name: title,
        order
      })),
      tasks: []
    };
    const ids = new Map();
    Object.values(buckets).forEach((tasks, index) =>
      tasks.forEach(([title, from, days, more = {}]) => {
        const id = newId();
        ids.set(title, id);
        const dueDate = from === null ? '' : work.shiftDay(START, from + days - 1);
        plan.tasks.push({
          id,
          title,
          bucketId: plan.buckets[index].id,
          priority: more.high ? 'high' : 'normal',
          progress: 'not-started',
          startDate: from === null || days === 1 ? '' : work.shiftDay(START, from),
          dueDate,
          description: '',
          assignedTo: '',
          labels: more.labels || [],
          after: more.after || [],
          ...(more.milestone ? { milestone: true } : {}),
          ...(more.repeat ? { repeat: { every: 1, ...more.repeat } } : {}),
          ...(more.sprint === undefined ? {} : { sprintId: plan.sprints[more.sprint].id }),
          ...(more.points ? { fields: { [plan.fields[0].id]: more.points } } : {}),
          ...(more.steps
            ? {
                steps: more.steps.map(text => ({
                  id: newId(),
                  text,
                  done: false
                }))
              }
            : {})
        });
      })
    );
    plan.tasks.forEach(task => {
      const { after } = task;
      delete task.after;
      if (after.length) task.waits = after.map(title => ids.get(title));
    });
    return plan;
  }

  const daysIn = plan =>
    [...plan.tasks.flatMap(task => [task.startDate, task.dueDate]), ...(plan.sprints || []).map(sprint => sprint.start)].filter(Boolean).sort();
  const onMonday = date => work.shiftDay(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

  // Makes a new plan. Dates move along with the first day, and everything gets names of its own.
  function build(source, { title, start, now = new Date() }) {
    const from = daysIn(source)[0];
    // A plan made from another keeps its weekdays when it can: whole weeks are only added for repeats and sprints.
    const by = from ? work.daysBetween(source.keepWeek ? onMonday(from) : from, start) : 0;
    const move = date => (date ? work.shiftDay(date, by) : '');
    const names = new Map();
    const fresh = id => {
      if (!names.has(id)) names.set(id, newId());
      return names.get(id);
    };
    const name = String(title || '').trim();
    if (!name) throw new Error('A plan name is required.');
    const stamp = now.toISOString();
    return {
      id: newId(),
      title: name.slice(0, 160),
      description: source.description || '',
      createdAt: stamp,
      updatedAt: stamp,
      ...(Object.keys(source.labelNames || {}).length ? { labelNames: { ...source.labelNames } } : {}),
      ...(source.fields?.length
        ? {
            fields: source.fields.map(field => ({
              ...field,
              id: fresh(field.id)
            }))
          }
        : {}),
      ...(source.sprints?.length
        ? {
            sprints: source.sprints.map(sprint => ({
              ...sprint,
              id: fresh(sprint.id),
              start: move(sprint.start),
              end: move(sprint.end)
            }))
          }
        : {}),
      ...(source.goals?.length ? { goals: source.goals.map(goal => ({ ...goal, id: fresh(goal.id), due: move(goal.due), state: '' })) } : {}),
      ...(source.colourRules?.length
        ? {
            colourRules: source.colourRules.map(rule => ({
              ...rule,
              field: rule.field.startsWith('own:') ? `own:${fresh(rule.field.slice(4))}` : rule.field,
              value: rule.field === 'bucket' ? fresh(rule.value) : rule.value
            }))
          }
        : {}),
      ...(source.calendar ? { calendar: source.calendar } : {}),
      ...(source.capacity ? { capacity: { ...source.capacity } } : {}),
      buckets: source.buckets.map(bucket => ({
        ...bucket,
        id: fresh(bucket.id)
      })),
      tasks: source.tasks.map(task => {
        const { comments, files, history, doneAt, ...rest } = task;
        const next = {
          ...rest,
          id: fresh(task.id),
          bucketId: fresh(task.bucketId),
          progress: 'not-started',
          startDate: move(task.startDate),
          dueDate: move(task.dueDate),
          labels: [...(task.labels || [])],
          createdAt: stamp,
          updatedAt: stamp
        };
        if (task.waits) next.waits = task.waits.map(fresh);
        if (task.parent) next.parent = fresh(task.parent);
        if (task.goals) next.goals = task.goals.map(fresh);
        if (task.sprintId) next.sprintId = fresh(task.sprintId);
        if (task.fields) next.fields = Object.fromEntries(Object.entries(task.fields).map(([id, value]) => [fresh(id), value]));
        if (task.steps)
          next.steps = task.steps.map(step => ({
            ...step,
            id: newId(),
            done: false
          }));
        // The day of the month belongs to the new date.
        if (next.repeat?.day)
          next.repeat = {
            ...next.repeat,
            day: Number((next.dueDate || next.startDate).slice(8))
          };
        return next;
      })
    };
  }
  const ready = id => {
    const found = READY.find(item => item.id === id);
    if (!found) throw new Error('This template was not found.');
    return write(found);
  };
  // What the New page shows. "source" is what a picture is compared with.
  const items = Object.freeze(READY.map(({ id, name, group, more, inside, words }) => ({ id, name, group, about: more, inside, words, pictures: 1 })));
  const source = id => {
    const { group, more, inside, words, about, ...rest } = READY.find(item => item.id === id);
    return rest;
  };

  const LIST = READY.map(({ id, name, about, buckets }) => ({
    id,
    name,
    about,
    buckets: Object.values(buckets).map(tasks => tasks.length)
  }));

  return Object.freeze({
    items,
    source,
    LIST,
    ready,
    build
  });
});
