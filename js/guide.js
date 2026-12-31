// The plain-language guide. It describes the page in general terms and holds nothing personal.
import { h, card, panel } from './ui.js';

const list = (...items) => h('ul', { class: 'dots' }, items.map(i => h('li', {}, i)));
const steps = (...items) => h('ol', { class: 'guide-steps' }, items.map(i => h('li', {}, i)));
const b = t => h('strong', {}, t);
const to = (id, t) => h('a', { href: `#${id}` }, t);

export const guide = () => [
  panel('Guide', 'How to use this dashboard, in plain language.'),
  card('Every day', steps(
    ['Open this site and type your password. Each browser stays signed in, so you only do this once per device. Bookmark it.'],
    ['Start on ', b('Home'), '. It shows your week, your top 3 priorities, the next 5 deadlines, and a warning if deadlines pile up.'],
    ['Choose a day in ', b('This week'), ' to see what is on it. A task you add there gets that day as its due date.'],
    ['Open anything by choosing its name. Type, and it saves by itself.'],
    ['Look at the top right corner. ', b('Saved'), ' means it is safe. ', b('Saving'), ' means wait a moment.'])),
  card('Add, finish, and delete', list(
    ['Type in any box that starts with ', b('New'), ', then press Enter.'],
    ['Check the box beside an item to complete it. Uncheck it to bring it back.'],
    ['Deleted items wait in ', to('trash', 'Trash'), ' until you restore them or delete them forever.'])),
  card('Steps and the progress bar', list(
    ['Open an item and list everything it needs under ', b('Steps to finish'), '. Press Enter for the next step.'],
    ['Check a step and the bar moves. Use the up arrow to change the order.'],
    ['A step can have its own date. Those dates show on the Calendar only, so Home stays calm.'])),
  card('Wins and your timeline', list(
    ['On ', b('Home'), ' or ', to('wins', 'Wins'), ', tap an everyday button such as ', b('Wrote'), ' to log it. Each win adds a layer of rock to your year.'],
    ['For anything else, type what you did and choose ', b('Small win'), ', ', b('Step'), ', or ', b('Milestone'), '. Milestones become clay pots.'],
    ['Finishing a step, a task, or an article stage logs itself. If you uncheck it, the win goes away.'],
    ['Dashed pots are your real dates ahead. Choose any pot to see what it is.'],
    ['On the Wins tab, ', b('Change these buttons'), ' lets you rename, add, reorder, or delete the everyday buttons.'],
    ['Nothing counts missed days. Tapping ', b('Undo'), ' right after logging removes it.'])),
  card('What the tags mean', list(
    [b('Needs date'), ' and ', b('Needs info'), ' mark something missing. They go away when you fill it in. Home lists all of them under Missing details.'],
    ['Something you typed under ', b('Still needs'), ' stays until you clear that box.'],
    [b('Optional'), ' means you have not said yes to it yet, so it never counts as overdue.'])),
  card('Google Calendar', list(
    ['Once it is connected, your events show on the Calendar tab and on Home. This site can only read your calendar. It cannot change it.'],
    ['It updates every few hours. ', b('Update now on GitHub'), ' on the Calendar tab does it sooner: choose Run workflow there.'])),
  card('Tabs with something extra', list(
    [b('Articles: '), 'drag a card to a new column, or use the menu on the card.'],
    [b('Calls: '), 'mark one Yes and you can turn it into an article or a conference.'],
    [b('Teaching: '), 'list your weekly steps once, then add all your weeks together. Never enter student names, grades, or emails.'],
    [b('Dissertation: '), 'the writing timer keeps going on other tabs, then offers to log your session.'],
    [b('Exams: '), 'in Zotero, export a collection as CSV, then choose that file under Reading lists.'],
    [b('Ideas: '), 'save a thought now, and turn it into a task or an article later.'])),
  card('Change your tabs', h('p', {}, 'In ', to('site-settings', 'Settings'), ' you can add, rename, reorder, and hide tabs, and pick folder patterns. Hiding a tab never deletes what is in it.')),
  card('Keep a backup', h('p', {}, 'About once a month, open ', to('site-settings', 'Settings'), ' and choose ', b('Export everything'), '. Keep the file somewhere private. To bring it back, choose it under Import. You will see what would change first.')),
  card('If something looks wrong', list(
    [b('Offline: '), 'keep working. Changes stay in this browser and save when you reconnect.'],
    [b('Error: '), 'choose Try again. If that does not help, reload the page. Unsaved changes are kept in this browser.'],
    [b('Edited in two places: '), 'choose the version you want, or keep both.'],
    [b('Password works, but it says the key expired: '), 'keys last up to one year. Choose Set up again and follow the steps. Your data is safe.'],
    [b('Forgot your password: '), 'choose Set up again on the sign-in page and pick a new one.'],
    [b('Lost a device: '), 'delete the key in your GitHub settings, then set up again.'])),
  card('Who can see this', h('p', {}, 'Only you. The address of this site is public, but it shows nothing except the sign-in box. Your deadlines, notes, and calendar are kept in a private GitHub repository.')),
];
