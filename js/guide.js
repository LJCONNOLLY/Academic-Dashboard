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
    [b('Home'), ' shows one bar for each part of your work. The more you finish, the more it fills. Choose a bar to open that page.'],
    ['Each page is a trail of steps. The blue box is what to do next. When it is finished, check its circle and the trail moves on.'],
    ['Hard to begin? Pick a number of minutes and push the big button. When time is up, those minutes are already saved as a win.'],
    ['Then write one messy line about what you got done, and say where the step is now. Your line waits for you in the white ', b('Last time'), ' box, and you can change it.'],
    ['Writing steps go through ', b('Draft'), ', ', b('Edit'), ', and ', b('Finalize'), ' before they are checked off. You can turn that on or off for any step.'],
    ['Everything else is behind the ', b('Menu'), ' button: your calendar, to-do list, wins, search, and other pages.'],
    ['Look at the bottom of any page. ', b('Saved'), ' means it is safe. ', b('Saving'), ' means wait a moment.'])),
  card('Add, finish, and delete', list(
    ['Type in any box that starts with ', b('New'), ', then press Enter.'],
    ['Check the box beside an item to complete it. Uncheck it to bring it back.'],
    ['Deleted items wait in ', to('trash', 'Trash'), ' until you restore them or delete them forever.'])),
  card('Steps, substeps, and the bars', list(
    ['Each step counts once, and substeps count as part of their step. A loose task on a page counts as one step.'],
    [to('todo', 'To-do list'), ' shows every project. Choose ', b('Show steps'), ' to open one as a checklist.'],
    ['Choose ', b('Substep'), ' to break the next step into smaller pieces. Finish them all and the step checks itself, unless it is a writing step that still needs editing. For any other step, use ', b('Edit steps'), '.'],
    ['Choose ', b('Edit steps'), ' to change the words, dates, or order.'],
    ['For a long project, add named parts in ', b('Edit steps'), ', such as "Prospectus" or "Chapter 1." You see one part at a time, and the next one opens when you finish.'],
    ['When a page has several projects, open one, choose Details, then ', b('Show this first'), ' to put it at the top.'],
    ['A step can have its own date, which shows on the Calendar. If a date passes, choose ', b('Pick a new date'), '. Nothing is lost.'])),
  card('Where everything else is', list(
    ['On each page, notes, links, dates, and other fields are under ', b('Details'), '.'],
    [to('everything', 'Everything else'), ' holds loose tasks, upcoming dates, top priorities, the crunch check, and missing details.'],
    ['Your other pages, plus Search, Guide, Trash, and Settings, are in the ', b('Menu'), '.'],
    ['To change the name in the welcome, open ', to('site-settings', 'Settings'), '.'])),
  card('Wins and your timeline', list(
    ['On ', to('wins', 'Wins'), ', tap an everyday button such as ', b('Wrote'), ' to log it. Each win adds a layer of rock to your year.'],
    ['For anything else, type what you did and choose ', b('Small win'), ', ', b('Step'), ', or ', b('Milestone'), '. Milestones become clay pots.'],
    ['Finishing a step, a task, or an article stage logs itself. If you uncheck it, the win goes away.'],
    ['Dashed pots are your real dates ahead. Choose any pot to see what it is.'],
    ['On the Wins tab, ', b('Change these buttons'), ' lets you rename, add, reorder, or delete the everyday buttons.'],
    ['Nothing counts missed days. Tapping ', b('Undo'), ' right after logging removes it.'])),
  card('What the tags mean', list(
    [b('Needs date'), ' and ', b('Needs info'), ' mark something missing. They go away when you fill it in. ', to('everything', 'Everything else'), ' lists all of them.'],
    ['Something you typed under ', b('Still needs'), ' stays until you clear that box.'],
    [b('Optional'), ' means you have not said yes to it yet, so its date can pass without a reminder.'])),
  card('Google Calendar', list(
    ['Once it is connected, your events show on the Calendar tab. This site can only read your calendar. It cannot change it.'],
    ['It updates every few hours. ', b('Update now on GitHub'), ' on the Calendar tab does it sooner: choose Run workflow there.'])),
  card('Tabs with something extra', list(
    [b('Articles: '), 'under Details, drag a card to a new column, or use the menu on the card.'],
    [b('Calls: '), 'mark one Yes and you can turn it into an article or a conference.'],
    [b('Teaching: '), 'under Details, list your weekly steps once, then add all your weeks together. Never enter student names, grades, or emails.'],
    [b('Dissertation: '), 'the writing timer, under Details, keeps going on other tabs, then offers to log your session.'],
    [b('Exams: '), 'in Zotero, export a collection as CSV, then choose that file under Details, then Reading lists.'],
    [b('Ideas: '), 'save a thought now, and turn it into a task or an article later.'])),
  card('Change your tabs', h('p', {}, 'In ', to('site-settings', 'Settings'), ' you can add, rename, reorder, and hide tabs. Hiding a tab never deletes what is in it.')),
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
