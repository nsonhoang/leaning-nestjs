/* eslint-disable @typescript-eslint/no-unsafe-call */
import { prisma } from 'src/libs/prisma';
import * as bcrypt from 'bcrypt';

async function main() {
  const saltOrRounds: number = 5;

  const user = await prisma.user.create({
    data: {
      email: 'admin@gmail.com',
      name: 'Admin Hoc Tap',
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      password: (await bcrypt.hash('12345678', saltOrRounds)) as string,
      phone: '1234567890',
    },
  });

  console.log({ user });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
  });
