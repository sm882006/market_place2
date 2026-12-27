import { z } from 'zod';

export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const first = result.error.issues[0];
    return res.status(400).json({
      message: first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid request payload.',
      errors: result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }
  req[source] = result.data;
  return next();
};

export const signupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
  email: z.string().trim().email('Enter a valid email address').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  collegeRollNo: z.string().trim().max(40).optional().default(''),
  department: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().max(25).optional().default(''),
});

export const loginSchema = z.object({
  identifier: z.string().trim().max(120).optional(),
  username: z.string().trim().max(120).optional(),
  email: z.string().trim().max(120).optional(),
  password: z.string().min(1, 'Password is required').max(128),
}).refine((d) => Boolean(d.identifier || d.username || d.email), {
  message: 'Username or email is required',
  path: ['identifier'],
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  price: z.coerce.number().finite().min(0, 'Price must be non-negative'),
  originalPrice: z.coerce.number().finite().min(0).nullable().optional(),
  category: z.string().trim().min(1, 'Category is required').max(60),
  condition: z.string().trim().max(40).optional(),
  handleTime: z.string().trim().max(80).optional(),
  contact: z.string().trim().min(1, 'Contact is required').max(100),
  location: z.string().trim().max(120).optional(),
  photo: z.string().optional(),
  photos: z.array(z.string()).max(10).optional(),
  description: z.string().trim().max(2000).optional(),
});

export const rentalCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  category: z.string().trim().min(1, 'Category is required').max(60),
  rentPerDay: z.coerce.number().finite().min(0, 'Rent per day must be non-negative'),
  deposit: z.coerce.number().finite().min(0, 'Deposit must be non-negative').optional().default(0),
  availableFrom: z.string().optional().nullable(),
  availableTill: z.string().optional().nullable(),
  condition: z.string().trim().max(40).optional(),
  contact: z.string().trim().min(1, 'Contact is required').max(100),
  location: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  photo: z.string().optional(),
  photos: z.array(z.string()).max(10).optional(),
});

export const reviewCreateSchema = z.object({
  orderId: z.string().trim().min(1, 'orderId is required'),
  rating: z.coerce.number().int('Rating must be an integer').min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(''),
});

export const reportCreateSchema = z.object({
  targetType: z.string().trim().min(1, 'targetType is required').max(40),
  targetId: z.string().trim().min(1, 'targetId is required').max(80),
  targetTitle: z.string().trim().max(160).optional().default(''),
  reason: z.string().trim().min(1, 'reason is required').max(200),
  details: z.string().trim().max(2000).optional().default(''),
});

export const lostFoundCreateSchema = z.object({
  name: z.string().trim().max(120).optional(),
  title: z.string().trim().max(120).optional(),
  type: z.enum(['lost', 'found']).optional().default('found'),
  category: z.string().trim().min(1, 'Category is required').max(60),
  location: z.string().trim().min(1, 'Location is required').max(120),
  date: z.string().optional().nullable(),
  description: z.string().trim().max(2000).optional(),
  photo: z.string().optional(),
  contact: z.string().trim().min(1, 'Contact is required').max(100),
}).refine((d) => Boolean((d.title && d.title.trim()) || (d.name && d.name.trim())), {
  message: 'Title is required',
  path: ['title'],
});

export const profileUpdateSchema = z.object({
  bio: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(25).optional(),
  department: z.string().trim().max(100).optional(),
  collegeRollNo: z.string().trim().max(40).optional(),
  avatar: z.string().optional(),
});
