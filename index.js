const { Client, GatewayIntentBits, Partials, EmbedBuilder } = require('discord.js');
require('dotenv').config();

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Channel]
});

client.on('ready', () => {
    console.log(`🔥 Logged in as ${client.user.tag}`);
});

/* =====================================================
   نظام السلاش حقك (ما لمسته)
===================================================== */

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'send-msg') return;

    await interaction.reply({ content: '📌 **وش الروم اللي تبغى أرسل فيه الرسالة؟**', ephemeral: true });

    const filter = m => m.author.id === interaction.user.id;
    const collector = interaction.channel.createMessageCollector({ filter, time: 120000 });

    let step = 0;
    let targetChannel = null;
    let useEmbed = false;
    let imageCount = 0;
    let role = null;

    collector.on('collect', async msg => {
        if (step === 0) {
            targetChannel = msg.mentions.channels.first();
            if (!targetChannel) return msg.reply('❌ منشن روم صحيح.');

            await msg.reply('🖼️ **تبغى إيمبد؟ (ايوا / لا)**');
            step++;
        }

        else if (step === 1) {
            useEmbed = msg.content.toLowerCase() === 'ايوا';
            await msg.reply('📷 **تبغى تضيف صور؟ كم صورة؟ (اكتب رقم أو لا)**');
            step++;
        }

        else if (step === 2) {
            if (!isNaN(msg.content)) {
                imageCount = parseInt(msg.content);
                if (imageCount < 0) imageCount = 0;
            }
            await msg.reply('👥 **تبغى تمنشن رتبة؟ (ايوا / لا)**');
            step++;
        }

        else if (step === 3) {
            if (msg.content.toLowerCase() === 'ايوا') {
                await msg.reply('🔔 **منشن الرتبة اللي تبغاها**');
                step++;
            } else {
                role = null;
                step = 5;
            }
        }

        else if (step === 4) {
            role = msg.mentions.roles.first();
            step = 5;
        }

        if (step === 5) {
            await msg.reply('✉️ **أرسل الآن الرسالة النهائية مع الصور**');
            step++;

            const finalCollector = interaction.channel.createMessageCollector({ filter, max: 1, time: 120000 });

            finalCollector.on('collect', async finalMsg => {
                let content = role ? `${role}` : '';

                if (useEmbed) {
                    const embed = new EmbedBuilder()
                        .setDescription(finalMsg.content || '')
                        .setColor('#00AEEF');

                    await targetChannel.send({
                        content: content || null,
                        embeds: [embed],
                        files: finalMsg.attachments.map(a => a)
                    });
                } else {
                    await targetChannel.send({
                        content: content ? `${content}\n${finalMsg.content}` : finalMsg.content,
                        files: finalMsg.attachments.map(a => a)
                    });
                }

                await finalMsg.reply('✅ **تم إرسال الرسالة بنجاح.**');
            });

            collector.stop();
        }
    });
});

/* =====================================================
   نظام الأمر !send (اللي طلبته)
===================================================== */

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    if (message.content === '!send') {
        await message.reply('📌 وش الروم اللي تبغى أرسل فيه الرسالة؟');

        const filter = (m) => m.author.id === message.author.id;
        const collector = message.channel.createMessageCollector({ filter, time: 120000 });

        let step = 0;
        let targetChannel;
        let finalMessage;
        let wantImages = false;
        let imageCount = 0;
        let images = [];

        collector.on('collect', async (m) => {

            // اختيار الروم
            if (step === 0) {
                const channel = m.mentions.channels.first() || message.guild.channels.cache.get(m.content);
                if (!channel) return m.reply('❌ ما لقيت الروم، حاول مرة ثانية.');

                targetChannel = channel;
                step++;
                return m.reply('✏️ اكتب الرسالة اللي تبغى أرسلها:');
            }

            // كتابة الرسالة
            if (step === 1) {
                finalMessage = m.content;
                step++;
                return m.reply('🖼️ تبغى تضيف صور؟ (نعم / لا)');
            }

            // سؤال الصور
            if (step === 2) {
                if (m.content.toLowerCase() === 'نعم') {
                    wantImages = true;
                    step++;
                    return m.reply('🔢 كم صورة تبغى تحط؟ (من 1 إلى 10)');
                } else if (m.content.toLowerCase() === 'لا') {
                    wantImages = false;
                    step = 99;
                    return sendFinal();
                } else {
                    return m.reply('❌ لازم تكتب: نعم أو لا');
                }
            }

            // تحديد عدد الصور
            if (step === 3) {
                const num = parseInt(m.content);
                if (isNaN(num) || num < 1 || num > 10) {
                    return m.reply('❌ لازم رقم بين 1 و 10');
                }

                imageCount = num;
                step++;
                return m.reply(`📥 أرسل **${imageCount} صور** الآن (كل صورة في رسالة لحال).`);
            }

            // استقبال الصور
            if (step === 4) {
                if (m.attachments.size === 0) {
                    return m.reply('❌ لازم ترسل صورة.');
                }

                const attachment = m.attachments.first();
                images.push(attachment.url);

                if (images.length === imageCount) {
                    step = 99;
                    return sendFinal();
                } else {
                    return m.reply(`📥 استلمت صورة (${images.length}/${imageCount})… أرسل الباقي`);
                }
            }
        });

        async function sendFinal() {
            try {
                if (wantImages && images.length > 0) {
                    await targetChannel.send({
                        content: finalMessage,
                        files: images
                    });
                } else {
                    await targetChannel.send(finalMessage);
                }

                await message.reply('✅ تم إرسال الرسالة بنجاح.');
                collector.stop();
            } catch (err) {
                console.error(err);
                message.reply('❌ صار خطأ أثناء الإرسال.');
            }
        }
    }
});

client.login(process.env.TOKEN);


// =====================================================
// ====================== النهاية ========================
// =====================================================

// تم بناء هذا النظام بالكامل بواسطة:
// ESRO AI — Discord Bot
// جميع الحقوق محفوظة لدى Esro Store ❤️