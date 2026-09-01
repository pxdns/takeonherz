package net.ada.mixins;

import net.ada.Client;
import net.ada.api.eventbus.events.impl.core.MinecraftInitEvent;
import net.ada.api.eventbus.events.impl.core.TickEvent;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Minecraft.class)
public class MinecraftMixin {

    @Inject(method = "startGame", at = @At("TAIL"))
    private void herz$onMinecraftInit(CallbackInfo ci) {
        Client.INSTANCE.getEventBus().fireEvent(MinecraftInitEvent.class, new MinecraftInitEvent());
    }

    @Inject(method = "runTick", at = @At("HEAD"))
    private void herz$onTick(CallbackInfo ci) {
        Client.INSTANCE.getEventBus().fireEvent(TickEvent.class, new TickEvent());
    }
}
