jest.mock('../src/models/Enrollment', () => ({ find: jest.fn() }));
const Enrollment = require('../src/models/Enrollment');
const { passCoversItem, getAccess, canViewLesson } = require('../src/services/access.service');

const course = { _id: 'course1', accessType: 'paid', category: 'placement', branch: { slug: 'computer-science' }, tags: ['dsa'], companyTags: ['acme'] };
const user = { id: 'student1', role: 'student' };
function records(value) { Enrollment.find.mockReturnValue({ populate: () => ({ lean: async () => value }) }); }

beforeEach(() => records([]));

test('guest may view a preview lesson', async () => expect(await canViewLesson(null, { isPreview: true }, course)).toBe(true));
test('guest may not view a paid lesson', async () => expect(await canViewLesson(null, { isPreview: false }, course)).toBe(false));
test('student may access a free course', async () => expect(await getAccess(user, 'course', { accessType: 'free' })).toEqual({ allowed: true, reason: 'free' }));
test('student without enrollment cannot access paid course', async () => expect(await getAccess(user, 'course', course)).toEqual({ allowed: false, reason: 'none' }));
test('lifetime enrollment grants access', async () => { records([{ itemType: 'course', item: { _id: 'course1' }, expiresAt: null }]); expect(await getAccess(user, 'course', course)).toEqual({ allowed: true, reason: 'enrolled' }); });
test('expired enrollment does not grant access', async () => { records([{ itemType: 'course', item: { _id: 'course1' }, expiresAt: new Date(Date.now() - 60000) }]); expect(await getAccess(user, 'course', course)).toEqual({ allowed: false, reason: 'none' }); });
test('active pass that covers item grants access', async () => { records([{ itemType: 'pass', item: { status: 'published', rules: [{ category: 'placement' }] }, expiresAt: new Date(Date.now() + 60000) }]); expect(await getAccess(user, 'course', course)).toEqual({ allowed: true, reason: 'pass' }); });
test('different category or branch rule does not cover item', () => {
  expect(passCoversItem({ rules: [{ category: 'gate' }] }, 'course', course)).toBe(false);
  expect(passCoversItem({ rules: [{ branch: 'mechanical' }] }, 'course', course)).toBe(false);
});
test('expired pass does not grant access', async () => { records([{ itemType: 'pass', item: { status: 'published', rules: [{ category: 'placement' }] }, expiresAt: new Date(Date.now() - 60000) }]); expect(await getAccess(user, 'course', course)).toEqual({ allowed: false, reason: 'none' }); });
test('admin always has access', async () => expect(await getAccess({ id: 'admin', role: 'admin' }, 'course', course)).toEqual({ allowed: true, reason: 'admin' }));
