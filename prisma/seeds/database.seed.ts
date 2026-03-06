import { prisma } from 'src/libs/prisma';
import * as bcrypt from 'bcrypt';

async function main() {
  const saltOrRounds: number = 20;

  const user = await prisma.user.create({
    data: {
      email: 'admin@gmail.com',
      name: 'Admin Hoc Tap',
      password: (await bcrypt.hash('123456', saltOrRounds)) as string,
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
